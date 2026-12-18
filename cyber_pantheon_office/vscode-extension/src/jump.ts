import * as fs from 'node:fs';
import * as vscode from 'vscode';
import type { JumpResult } from './types';

const EXACT_COMMAND_CANDIDATES = [
  'antigravity.openConversation',
  'antigravity.focusConversation',
  'antigravity.selectConversation',
  'antigravity.switchConversation',
  'cascade.openConversation',
  'jetski.openConversation',
];

const DISCOVERY_INCLUDE_RE =
  /^(antigravity|cascade|jetski|gemini)\..*(open|focus|select|show|switch|toggle).*(conv|chat|cascade|session|thread)/i;

const DISCOVERY_EXCLUDE_RE = /(new|create|clear|delete|reset|settings|export|copy)/i;

interface TranscriptEntry {
  step_index?: number;
  source?: string;
  type?: string;
  status?: string;
  created_at?: string;
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  content?: string;
  error?: string;
  tool_calls?: Array<{ name?: string; args?: Record<string, unknown> }>;
}

function formatNum(n: number | undefined): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

function truncateBlock(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, maxChars).trimEnd()}\n\n… *(truncated ${trimmed.length - maxChars} chars)*`;
}

export function formatTranscriptAsMarkdown(
  transcriptPath: string,
  conversationId: string,
  label?: string,
  maxTurns = 40
): string {
  const raw = fs.readFileSync(transcriptPath, 'utf8');
  const lines = raw.split(/\r?\n/);

  const entries: TranscriptEntry[] = [];
  for (const line of lines) {
    const s = line.trim();
    if (!s || !s.startsWith('{')) continue;
    try {
      const obj = JSON.parse(s) as TranscriptEntry;
      if (obj && typeof obj === 'object') {
        entries.push(obj);
      }
    } catch {
      // Skip malformed line
    }
  }

  // Keep the latest ~maxTurns meaningful entries
  const meaningful = entries.filter((e) => {
    const hasContent = typeof e.content === 'string' && e.content.trim().length > 0;
    const hasTools = Array.isArray(e.tool_calls) && e.tool_calls.length > 0;
    const hasError = typeof e.error === 'string' && e.error.trim().length > 0;
    return hasContent || hasTools || hasError;
  });

  const recent = meaningful.slice(-maxTurns);
  const title = label ? `${label} — Live Conversation Transcript` : 'Live Conversation Transcript';
  const out: string[] = [
    `# ${title}`,
    '',
    `- **Conversation URI**: \`conversation://${conversationId}\``,
    `- **Transcript File**: \`${transcriptPath}\``,
    `- **Showing**: Latest **${recent.length}** of **${meaningful.length}** entries`,
    '',
    '---',
    '',
  ];

  for (const e of recent) {
    const type = String(e.type || 'EVENT').toUpperCase();
    const source = String(e.source || '').toUpperCase();
    const status = String(e.status || '').toUpperCase();
    const ts = e.created_at ? ` · \`${e.created_at}\`` : '';
    const step = typeof e.step_index === 'number' ? `#${e.step_index}` : '';

    let roleHeading = `### ${step} ${source || type}${ts}`;
    if (type === 'USER_INPUT' || source === 'USER') {
      roleHeading = `### 👤 User ${step}${ts}`;
    } else if (type === 'PLANNER_RESPONSE') {
      const modelTag = e.model ? ` · \`${e.model}\`` : '';
      const tokParts: string[] = [];
      if (typeof e.input_tokens === 'number') tokParts.push(`in ${formatNum(e.input_tokens)}`);
      if (typeof e.output_tokens === 'number') tokParts.push(`out ${formatNum(e.output_tokens)}`);
      if (typeof e.cache_read_tokens === 'number' && e.cache_read_tokens > 0) {
        tokParts.push(`cache ${formatNum(e.cache_read_tokens)}`);
      }
      const tokTag = tokParts.length > 0 ? ` · (${tokParts.join(', ')})` : '';
      roleHeading = `### 🤖 Assistant ${step}${modelTag}${tokTag}${ts}`;
    } else if (type === 'SYSTEM_MESSAGE' || source === 'SYSTEM') {
      roleHeading = `### ⚙️ System ${step}${ts}`;
    } else if (type === 'GENERIC') {
      roleHeading = `### 🛠️ Tool Output ${step}${status ? ` [${status}]` : ''}${ts}`;
    }

    out.push(roleHeading, '');

    if (Array.isArray(e.tool_calls) && e.tool_calls.length > 0) {
      const names = e.tool_calls
        .map((tc) => (tc && typeof tc.name === 'string' ? `\`${tc.name}\`` : '`tool`'))
        .join(', ');
      out.push(`> **Tool calls**: ${names}`, '');
    }

    if (typeof e.error === 'string' && e.error.trim()) {
      out.push(`> **Error**: ${e.error.trim()}`, '');
    }

    if (typeof e.content === 'string' && e.content.trim()) {
      const limit = type === 'GENERIC' ? 1_200 : 4_000;
      out.push(truncateBlock(e.content, limit), '');
    }

    out.push('---', '');
  }

  return out.join('\n');
}

async function tryTier1CommandDiscovery(conversationId: string): Promise<JumpResult | null> {
  let allCommands: string[];
  try {
    allCommands = await vscode.commands.getCommands(true);
  } catch {
    return null;
  }

  const commandSet = new Set(allCommands);
  const candidates: string[] = [];
  const seen = new Set<string>();

  for (const exact of EXACT_COMMAND_CANDIDATES) {
    if (commandSet.has(exact) && !seen.has(exact)) {
      candidates.push(exact);
      seen.add(exact);
    }
  }

  for (const cmd of allCommands) {
    if (seen.has(cmd)) continue;
    if (DISCOVERY_INCLUDE_RE.test(cmd) && !DISCOVERY_EXCLUDE_RE.test(cmd)) {
      candidates.push(cmd);
      seen.add(cmd);
    }
  }

  for (const cmd of candidates) {
    try {
      await vscode.commands.executeCommand(cmd, conversationId);
      return {
        ok: true,
        method: `command:${cmd}`,
        message: `Opened in Antigravity (${cmd})`,
      };
    } catch {
      // Retry with object payload convention if positional string failed
      try {
        await vscode.commands.executeCommand(cmd, { conversationId });
        return {
          ok: true,
          method: `command:${cmd}`,
          message: `Opened in Antigravity (${cmd})`,
        };
      } catch {
        // Try next candidate
      }
    }
  }

  return null;
}

async function tryTier2UriDispatch(conversationId: string): Promise<JumpResult | null> {
  const uriScheme = (vscode.env.uriScheme || '').trim();
  const isAntigravityHost = uriScheme.toLowerCase().includes('antigravity');

  // Only trust URI scheme dispatch when running inside Antigravity IDE.
  // On Linux/macOS/Windows outside Antigravity, openExternal('conversation://...') may hand off
  // to the OS launcher and fail silently if no handler is registered.
  if (!isAntigravityHost) {
    return null;
  }

  const uriCandidates: Array<{ uri: string; method: string; message: string }> = [
    {
      uri: `${uriScheme}://conversation/${conversationId}`,
      method: `uri:${uriScheme}`,
      message: `Opened via ${uriScheme}:// URI`,
    },
    {
      uri: `conversation://${conversationId}`,
      method: 'uri:conversation',
      message: 'Opened via conversation:// URI',
    },
  ];

  for (const candidate of uriCandidates) {
    try {
      const opened = await vscode.env.openExternal(vscode.Uri.parse(candidate.uri));
      if (opened) {
        return {
          ok: true,
          method: candidate.method,
          message: candidate.message,
        };
      }
    } catch {
      // Try next URI candidate
    }
  }

  return null;
}

async function tryTier3TranscriptTab(
  conversationId: string,
  label?: string,
  transcriptPath?: string | null
): Promise<JumpResult | null> {
  if (!transcriptPath) return null;
  try {
    if (!fs.existsSync(transcriptPath) || !fs.statSync(transcriptPath).isFile()) {
      return null;
    }
  } catch {
    return null;
  }

  try {
    const markdown = formatTranscriptAsMarkdown(transcriptPath, conversationId, label, 40);
    const doc = await vscode.workspace.openTextDocument({
      content: markdown,
      language: 'markdown',
    });
    await vscode.window.showTextDocument(doc, { preview: true });

    const uri = `conversation://${conversationId}`;
    const copyBtn = 'Copy conversation:// URI';
    void vscode.window
      .showInformationMessage(
        `Opened live transcript for ${label || conversationId.slice(0, 8)}`,
        copyBtn
      )
      .then((choice) => {
        if (choice === copyBtn) {
          void vscode.env.clipboard.writeText(uri);
        }
      });

    return {
      ok: true,
      method: 'transcript-tab',
      message: 'Opened live conversation transcript tab',
    };
  } catch {
    return null;
  }
}

export async function openConversationDirectly(
  conversationId: string,
  opts?: { label?: string; transcriptPath?: string | null }
): Promise<JumpResult> {
  const cid = (conversationId || '').trim();
  if (!cid) {
    return {
      ok: false,
      method: 'invalid',
      message: 'No conversation ID available',
    };
  }

  // Tier 1: Live Antigravity / Cascade / Jetski IDE command discovery
  const tier1 = await tryTier1CommandDiscovery(cid);
  if (tier1) return tier1;

  // Tier 2: Antigravity URI scheme dispatch
  const tier2 = await tryTier2UriDispatch(cid);
  if (tier2) return tier2;

  // Tier 3: Direct Live Transcript Markdown Editor Tab (works in both Antigravity & VS Code)
  const tier3 = await tryTier3TranscriptTab(cid, opts?.label, opts?.transcriptPath);
  if (tier3) return tier3;

  // Tier 4: Final clipboard fallback
  const uri = `conversation://${cid}`;
  try {
    await vscode.env.clipboard.writeText(uri);
    void vscode.window.showInformationMessage(
      `Copied ${uri} to clipboard (paste into Antigravity to open).`
    );
    return {
      ok: true,
      method: 'clipboard',
      message: `Copied ${uri} to clipboard`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      method: 'error',
      message: `Failed to open or copy conversation URI: ${msg}`,
    };
  }
}
