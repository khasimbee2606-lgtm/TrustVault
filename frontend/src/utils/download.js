import { getApiBase, getAuthHeaders } from '../api/client';

export async function downloadDocument(doc) {
  const res = await fetch(`${getApiBase()}/documents/${doc.id}/download`, {
    credentials: 'include',
    headers: {
      ...getAuthHeaders(),
      'X-Idempotency-Key': `download-${doc.id}-${Date.now()}`,
    },
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Download failed or unauthorized');
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = window.document.createElement('a');
  a.href = url;
  a.download = doc.name || 'document';
  window.document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
