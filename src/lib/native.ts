// Bridge to the Android native layer (the PdfcutNative Capacitor plugin in android/app/src/main/java).
// Every function is a no-op outside the Android app, so callers must check isNativeAndroid() first.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isNativeAndroid } from './platform';
import { uid } from './util';

export interface IncomingFile {
  /** Absolute path in the app's cache directory. */
  path: string;
  name: string;
  size: number;
  mimeType: string;
}

export interface SavedFile {
  uri: string;
  /** Final file name, which may differ from the requested one when a file with that name already existed. */
  name: string;
  /** Human-readable location, e.g. "Documents/PDFCut/report.pdf". */
  displayPath: string;
  /** True when the save fell back to the system picker and the user closed it without choosing a location. */
  cancelled?: boolean;
}

export interface NativeDeviceInfo {
  totalMemMB: number;
  availMemMB: number;
  lowMemory: boolean;
  javaHeapLimitMB: number;
  cpus: number;
  freeStorageMB: number;
  totalStorageMB: number;
  webViewVersion: string;
}

interface PdfcutNativePlugin {
  writeTemp(options: { id: string; data: string; append: boolean }): Promise<{ path: string }>;
  saveToDocuments(options: { path: string; name: string; mimeType: string }): Promise<SavedFile>;
  saveAs(options: { path: string; name: string; mimeType: string }): Promise<SavedFile & { cancelled: boolean }>;
  share(options: { path: string; name: string; mimeType: string; title?: string }): Promise<void>;
  open(options: { path: string; name: string; mimeType: string }): Promise<void>;
  print(options: { path: string; name: string }): Promise<void>;
  openExternal(options: { url: string }): Promise<void>;
  consumeIncoming(): Promise<{ files: IncomingFile[] }>;
  deviceInfo(): Promise<NativeDeviceInfo>;
  addListener(eventName: 'incomingFile', listener: (file: IncomingFile) => void): Promise<PluginListenerHandle>;
}

const plugin = registerPlugin<PdfcutNativePlugin>('PdfcutNative');

// 3 MB chunks, a multiple of 3 bytes so every chunk is valid base64 on its own. Large outputs are
// streamed to a cache file in pieces instead of being sent through the bridge in one string.
const CHUNK_BYTES = 3 * 1024 * 1024;

function readBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'));
    reader.onload = () => {
      const text = String(reader.result);
      const comma = text.indexOf(',');
      resolve(comma >= 0 ? text.slice(comma + 1) : text);
    };
    reader.readAsDataURL(blob);
  });
}

/** Writes the bytes to a private cache file and returns its path. */
export async function writeTempFile(bytes: Uint8Array): Promise<string> {
  const id = uid();
  let path = '';
  if (bytes.length === 0) {
    path = (await plugin.writeTemp({ id, data: '', append: false })).path;
  }
  for (let offset = 0; offset < bytes.length; offset += CHUNK_BYTES) {
    const part = bytes.subarray(offset, Math.min(bytes.length, offset + CHUNK_BYTES));
    const data = await readBase64(new Blob([part as unknown as BlobPart]));
    path = (await plugin.writeTemp({ id, data, append: offset > 0 })).path;
  }
  return path;
}

async function withTempFile<T>(bytes: Uint8Array, fn: (path: string) => Promise<T>): Promise<T> {
  if (!isNativeAndroid()) throw new Error('Native file access is only available in the Android app');
  return fn(await writeTempFile(bytes));
}

/** Saves into Documents/PDFCut (or opens the system file picker on Android 9 and older). */
export function saveToDocuments(bytes: Uint8Array, name: string, mimeType: string): Promise<SavedFile> {
  return withTempFile(bytes, (path) => plugin.saveToDocuments({ path, name, mimeType }));
}

/** Opens the system "create document" picker so the user can choose where the file goes. */
export function saveAs(bytes: Uint8Array, name: string, mimeType: string): Promise<SavedFile & { cancelled: boolean }> {
  return withTempFile(bytes, (path) => plugin.saveAs({ path, name, mimeType }));
}

export function shareFile(bytes: Uint8Array, name: string, mimeType: string, title?: string): Promise<void> {
  return withTempFile(bytes, (path) => plugin.share({ path, name, mimeType, title }));
}

export function openFile(bytes: Uint8Array, name: string, mimeType: string): Promise<void> {
  return withTempFile(bytes, (path) => plugin.open({ path, name, mimeType }));
}

export function printFile(bytes: Uint8Array, name: string): Promise<void> {
  return withTempFile(bytes, (path) => plugin.print({ path, name }));
}

/** Opens a link or mailto: address in another app instead of inside the WebView. */
export async function openExternal(url: string): Promise<void> {
  if (isNativeAndroid()) return plugin.openExternal({ url });
  window.open(url, '_blank', 'noopener,noreferrer');
}

async function toFile(incoming: IncomingFile): Promise<File> {
  const response = await fetch(Capacitor.convertFileSrc(incoming.path));
  if (!response.ok) throw new Error(`Could not read ${incoming.name}`);
  const buffer = await response.arrayBuffer();
  return new File([buffer], incoming.name, { type: incoming.mimeType || 'application/pdf' });
}

/** PDFs handed to PDFCut by another app ("Open with" or Share), waiting since the last call. */
export async function consumeIncomingFiles(): Promise<File[]> {
  if (!isNativeAndroid()) return [];
  const { files } = await plugin.consumeIncoming();
  const out: File[] = [];
  for (const file of files) {
    try {
      out.push(await toFile(file));
    } catch {
      // A file another app revoked access to is skipped; the rest still open.
    }
  }
  return out;
}

/** Resolves once the listener is registered, so nothing that arrives in the meantime is missed. */
export function onIncomingFile(listener: (file: File) => void): Promise<void> {
  if (!isNativeAndroid()) return Promise.resolve();
  return plugin
    .addListener('incomingFile', (incoming) => {
      void toFile(incoming)
        .then(listener)
        .catch(() => undefined);
    })
    .then(() => undefined);
}

export async function deviceInfo(): Promise<NativeDeviceInfo | null> {
  if (!isNativeAndroid()) return null;
  try {
    return await plugin.deviceInfo();
  } catch {
    return null;
  }
}
