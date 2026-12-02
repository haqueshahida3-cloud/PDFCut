// Saving, sharing, opening and printing results.
// In the browser and the desktop app these use the browser's download and print dialogs. In the
// Android app they go through the native layer, so exports land in Documents/PDFCut (or the folder
// the user picks), can be shared with other apps and are printed by the system print service.
import i18next from 'i18next';
import { toast } from '../store/app';
import * as native from './native';
import { isNativeAndroid } from './platform';
import { blobOf, downloadBlob, errMessage } from './util';

export type OutputData = Blob | Uint8Array | string;

async function toBytes(data: OutputData): Promise<Uint8Array> {
  if (typeof data === 'string') return new TextEncoder().encode(data);
  if (data instanceof Blob) return new Uint8Array(await data.arrayBuffer());
  return data;
}

/** "text/plain;charset=utf-8" -> "text/plain"; Android needs the bare MIME type. */
function mimeOf(type?: string): string {
  return (type ?? 'application/octet-stream').split(';')[0].trim() || 'application/octet-stream';
}

/** File systems reject slashes and control characters, and an empty name is never what the user meant. */
export function safeFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').trim();
  return cleaned || 'document.pdf';
}

/**
 * Saves a result. Android: Documents/PDFCut, with Share and "Save as…" offered afterwards.
 * Everywhere else: the browser's download.
 */
export async function saveOutput(data: OutputData, name: string, type?: string): Promise<void> {
  if (!isNativeAndroid()) {
    downloadBlob(data, name, type);
    return;
  }
  try {
    const bytes = await toBytes(data);
    const mimeType = mimeOf(type);
    const saved = await native.saveToDocuments(bytes, safeFileName(name), mimeType);
    if (saved.cancelled) return;
    toast({
      kind: 'success',
      title: i18next.t('output.saved', { name: saved.name }),
      message: saved.displayPath,
      duration: 9000,
      actionLabel: i18next.t('output.share'),
      onAction: () => void shareOutput(bytes, saved.name, mimeType),
      secondaryActionLabel: i18next.t('output.save_as'),
      onSecondaryAction: () => void saveOutputAs(bytes, saved.name, mimeType),
    });
  } catch (e) {
    toast({ kind: 'error', title: i18next.t('output.save_failed'), message: errMessage(e) });
  }
}

/** Android: lets the user choose the folder and file name. Elsewhere: an ordinary download. */
export async function saveOutputAs(data: OutputData, name: string, type?: string): Promise<void> {
  if (!isNativeAndroid()) {
    downloadBlob(data, name, type);
    return;
  }
  try {
    const bytes = await toBytes(data);
    const result = await native.saveAs(bytes, safeFileName(name), mimeOf(type));
    if (result.cancelled) return;
    toast({ kind: 'success', title: i18next.t('output.saved', { name: result.name }), message: result.displayPath });
  } catch (e) {
    toast({ kind: 'error', title: i18next.t('output.save_failed'), message: errMessage(e) });
  }
}

/** Android: the system share sheet. Elsewhere: the Web Share API when present, otherwise a download. */
export async function shareOutput(data: OutputData, name: string, type?: string): Promise<void> {
  try {
    const bytes = await toBytes(data);
    const mimeType = mimeOf(type);
    if (isNativeAndroid()) {
      await native.shareFile(bytes, safeFileName(name), mimeType, i18next.t('output.share_title', { name }));
      return;
    }
    const file = new File([bytes as unknown as BlobPart], safeFileName(name), { type: mimeType });
    const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], title: name });
      return;
    }
    downloadBlob(bytes, name, type);
  } catch (e) {
    // Closing the share sheet is a normal outcome, not an error.
    if (e instanceof DOMException && e.name === 'AbortError') return;
    toast({ kind: 'error', title: i18next.t('output.share_failed'), message: errMessage(e) });
  }
}

/** Opens the result in another app (Android) or a new browser tab. */
export async function openOutput(data: OutputData, name: string, type?: string): Promise<void> {
  try {
    const bytes = await toBytes(data);
    if (isNativeAndroid()) {
      await native.openFile(bytes, safeFileName(name), mimeOf(type));
      return;
    }
    const url = URL.createObjectURL(blobOf(bytes, mimeOf(type)));
    window.open(url, '_blank', 'noopener');
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    toast({ kind: 'error', title: i18next.t('output.open_failed'), message: errMessage(e) });
  }
}

/** Prints a PDF: the Android print service, or a hidden iframe so the browser's print dialog handles it. */
export async function printOutput(bytes: Uint8Array, name = 'document.pdf'): Promise<void> {
  if (isNativeAndroid()) {
    try {
      await native.printFile(bytes, safeFileName(name));
    } catch (e) {
      toast({ kind: 'error', title: i18next.t('output.print_failed'), message: errMessage(e) });
    }
    return;
  }
  const url = URL.createObjectURL(blobOf(bytes, 'application/pdf'));
  const frame = document.createElement('iframe');
  frame.style.position = 'fixed';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  frame.src = url;
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      window.open(url, '_blank');
    }
    window.setTimeout(() => {
      frame.remove();
      URL.revokeObjectURL(url);
    }, 60_000);
  };
  document.body.appendChild(frame);
}
