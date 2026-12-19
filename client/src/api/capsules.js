export class ApiError extends Error {
  constructor(message, fields = {}, status) {
    super(message);
    this.fields = fields;
    this.status = status;
  }
}

async function request(path = '', options = {}) {
  let response;
  try {
    response = await fetch(`/api/capsules${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.');
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new ApiError(
      data?.error?.message || 'The server could not complete your request. Please try again.',
      data?.error?.fields,
      response.status,
    );
  if (data === null)
    throw new ApiError('The server returned an unexpected response. Please try again.');
  return data;
}

export const capsuleApi = {
  list: () => request(),
  create: (data) => request('', { method: 'POST', body: JSON.stringify(data) }),
  open: (id) => request(`/${id}`),
  remove: (id) => request(`/${id}`, { method: 'DELETE' }),
};
