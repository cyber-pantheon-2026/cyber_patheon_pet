import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { collectOfficeSnapshot } from './collector';
import { openConversationDirectly } from './jump';
import type { DeptOverride, Lang, OfficeSnapshot, RoomPrefs } from './types';

const VIEW_ID = 'cyber-pantheon-office.officeView';
const CMD_OPEN_TAB = 'cyber-pantheon-office.openInTab';
const CMD_REFRESH = 'cyber-pantheon-office.refresh';

const STATE_DEPT_OVERRIDES = 'cpOffice.deptOverrides';
const STATE_ROOM_PREFS = 'cpOffice.roomPrefs';
const STATE_LANG = 'cpOffice.lang';

interface WebviewIncomingMessage {
  type?: string;
  reqId?: string | number;
  conversationId?: string;
  label?: string;
  transcriptPath?: string | null;
  key?: string;
  override?: DeptOverride | null;
  prefs?: RoomPrefs;
  roomPrefs?: Record<string, RoomPrefs>;
  lang?: Lang;
}

class CyberPantheonOfficeController implements vscode.WebviewViewProvider, vscode.Disposable {
  private sidebarView: vscode.WebviewView | undefined;
  private editorPanel: vscode.WebviewPanel | undefined;
  private readonly disposables: vscode.Disposable[] = [];

  constructor(private readonly context: vscode.ExtensionContext) {
    this.disposables.push(
      vscode.workspace.onDidChangeConfiguration((ev) => {
        if (ev.affectsConfiguration('cyberPantheonOffice.antigravityDataDir')) {
          void this.refreshAllViews();
        }
      }),
      vscode.workspace.onDidChangeWorkspaceFolders(() => {
        void this.refreshAllViews();
      })
    );
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    if (this.editorPanel) {
      this.editorPanel.dispose();
      this.editorPanel = undefined;
    }
  }

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    _resolveContext: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    this.sidebarView = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'media')],
    };
    webviewView.webview.html = this.loadWebviewHtml();

    webviewView.webview.onDidReceiveMessage(
      (msg: WebviewIncomingMessage) => {
        void this.handleMessage(webviewView.webview, msg);
      },
      undefined,
      this.disposables
    );

    webviewView.onDidDispose(
      () => {
        if (this.sidebarView === webviewView) {
          this.sidebarView = undefined;
        }
      },
      undefined,
      this.disposables
    );
  }

  public openInEditorTab(): void {
    if (this.editorPanel) {
      this.editorPanel.reveal(vscode.ViewColumn.One);
      void this.pushSnapshotTo(this.editorPanel.webview);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'cyberPantheonOffice.tab',
      'Cyber Pantheon Office',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'media')],
      }
    );

    panel.iconPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'icon.png');
    panel.webview.html = this.loadWebviewHtml();

    panel.webview.onDidReceiveMessage(
      (msg: WebviewIncomingMessage) => {
        void this.handleMessage(panel.webview, msg);
      },
      undefined,
      this.disposables
    );

    panel.onDidDispose(
      () => {
        if (this.editorPanel === panel) {
          this.editorPanel = undefined;
        }
      },
      undefined,
      this.disposables
    );

    this.editorPanel = panel;
  }

  public async refreshAllViews(): Promise<void> {
    const webviews: vscode.Webview[] = [];
    if (this.sidebarView) webviews.push(this.sidebarView.webview);
    if (this.editorPanel) webviews.push(this.editorPanel.webview);
    if (webviews.length === 0) return;

    try {
      const snapshot = await this.collectLiveSnapshot();
      for (const wv of webviews) {
        void wv.postMessage({ type: 'snapshot', snapshot });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      for (const wv of webviews) {
        void wv.postMessage({ type: 'error', message });
      }
    }
  }

  private async collectLiveSnapshot(): Promise<OfficeSnapshot> {
    const config = vscode.workspace.getConfiguration('cyberPantheonOffice');
    const dataDir = config.get<string>('antigravityDataDir', '').trim();
    const activeWorkspaceNames = (vscode.workspace.workspaceFolders ?? [])
      .map((f) => f.name)
      .filter(Boolean);

    return collectOfficeSnapshot({
      dataDir: dataDir || undefined,
      activeWorkspaceNames,
      wasmDir: path.join(this.context.extensionPath, 'dist'),
    });
  }

  private getPersistedState(): {
    deptOverrides: Record<string, DeptOverride>;
    roomPrefs: Record<string, RoomPrefs>;
    lang: Lang | undefined;
  } {
    const deptOverrides = this.context.globalState.get<Record<string, DeptOverride>>(
      STATE_DEPT_OVERRIDES,
      {}
    );
    const roomPrefs = this.context.globalState.get<Record<string, RoomPrefs>>(
      STATE_ROOM_PREFS,
      {}
    );
    const savedLang = this.context.globalState.get<Lang>(STATE_LANG);
    return {
      deptOverrides,
      roomPrefs,
      lang: savedLang,
    };
  }

  private async pushSnapshotTo(
    webview: vscode.Webview,
    opts?: { includePersisted?: boolean; reqId?: string | number }
  ): Promise<void> {
    try {
      const snapshot = await this.collectLiveSnapshot();
      if (opts?.includePersisted) {
        const persisted = this.getPersistedState();
        await webview.postMessage({
          type: 'snapshot',
          reqId: opts.reqId,
          snapshot,
          deptOverrides: persisted.deptOverrides,
          roomPrefs: persisted.roomPrefs,
          lang: persisted.lang,
        });
      } else {
        await webview.postMessage({
          type: 'snapshot',
          reqId: opts?.reqId,
          snapshot,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await webview.postMessage({
        type: 'error',
        reqId: opts?.reqId,
        message,
      });
    }
  }

  private async handleMessage(
    webview: vscode.Webview,
    msg: WebviewIncomingMessage
  ): Promise<void> {
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case 'ready': {
        await this.pushSnapshotTo(webview, { includePersisted: true });
        break;
      }

      case 'refresh': {
        await this.pushSnapshotTo(webview, { reqId: msg.reqId });
        break;
      }

      case 'openConversation': {
        const cid = typeof msg.conversationId === 'string' ? msg.conversationId : '';
        const result = await openConversationDirectly(cid, {
          label: typeof msg.label === 'string' ? msg.label : undefined,
          transcriptPath:
            typeof msg.transcriptPath === 'string' ? msg.transcriptPath : null,
        });
        await webview.postMessage({
          type: 'openConversationResult',
          conversationId: cid,
          ok: result.ok,
          method: result.method,
          message: result.message,
        });
        break;
      }

      case 'saveDeptOverride': {
        const key = typeof msg.key === 'string' ? msg.key.trim() : '';
        if (!key) return;
        const current = {
          ...this.context.globalState.get<Record<string, DeptOverride>>(STATE_DEPT_OVERRIDES, {}),
        };
        if (msg.override === null || msg.override === undefined) {
          delete current[key];
        } else {
          const cleanSub =
            typeof msg.override.subtitle === 'string' ? msg.override.subtitle.trim() : '';
          const cleanDesc =
            typeof msg.override.description === 'string' ? msg.override.description.trim() : '';
          if (!cleanSub && !cleanDesc) {
            delete current[key];
          } else {
            current[key] = {
              ...(cleanSub ? { subtitle: cleanSub } : {}),
              ...(cleanDesc ? { description: cleanDesc } : {}),
            };
          }
        }
        await this.context.globalState.update(STATE_DEPT_OVERRIDES, current);
        this.syncPersistedToPeer(webview);
        break;
      }

      case 'saveRoomPrefs': {
        const current = {
          ...this.context.globalState.get<Record<string, RoomPrefs>>(STATE_ROOM_PREFS, {}),
        };
        if (typeof msg.key === 'string' && msg.key.trim() && msg.prefs) {
          current[msg.key.trim()] = msg.prefs;
        } else if (msg.roomPrefs && typeof msg.roomPrefs === 'object') {
          Object.assign(current, msg.roomPrefs);
        } else {
          return;
        }
        await this.context.globalState.update(STATE_ROOM_PREFS, current);
        this.syncPersistedToPeer(webview);
        break;
      }

      case 'saveLang': {
        if (msg.lang === 'en' || msg.lang === 'zh-TW' || msg.lang === 'ja') {
          await this.context.globalState.update(STATE_LANG, msg.lang);
          this.syncPersistedToPeer(webview);
        }
        break;
      }

      default:
        break;
    }
  }

  private syncPersistedToPeer(originWebview: vscode.Webview): void {
    const peer =
      this.sidebarView?.webview === originWebview
        ? this.editorPanel?.webview
        : this.sidebarView?.webview;
    if (!peer) return;
    void this.pushSnapshotTo(peer, { includePersisted: true });
  }

  private loadWebviewHtml(): string {
    const htmlPath = path.join(this.context.extensionPath, 'media', 'app.html');
    try {
      let html = fs.readFileSync(htmlPath, 'utf8');
      // Inject a clean CSP meta tag allowing inline styles/scripts and data/blob images only
      if (!/http-equiv=["']Content-Security-Policy["']/i.test(html)) {
        const cspMeta =
          '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; font-src data:;">';
        if (/<head>/i.test(html)) {
          html = html.replace(/<head>/i, `<head>\n  ${cspMeta}`);
        } else {
          html = `${cspMeta}\n${html}`;
        }
      }
      return html;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';" />
  <style>
    body { font-family: system-ui, sans-serif; background: #0f1224; color: #e2e8f0; padding: 24px; }
    code { background: #1e2240; padding: 2px 6px; border-radius: 4px; color: #38bdf8; }
  </style>
</head>
<body>
  <h2>Cyber Pantheon Office</h2>
  <p>Could not load bundled UI asset <code>media/app.html</code>.</p>
  <p><small>${msg.replace(/</g, '&lt;')}</small></p>
</body>
</html>`;
    }
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const controller = new CyberPantheonOfficeController(context);

  context.subscriptions.push(
    controller,
    vscode.window.registerWebviewViewProvider(VIEW_ID, controller, {
      webviewOptions: {
        retainContextWhenHidden: true,
      },
    }),
    vscode.commands.registerCommand(CMD_OPEN_TAB, () => {
      controller.openInEditorTab();
    }),
    vscode.commands.registerCommand(CMD_REFRESH, () => {
      void controller.refreshAllViews();
    })
  );
}

export function deactivate(): void {
  // All resources are cleaned up via context.subscriptions
}
