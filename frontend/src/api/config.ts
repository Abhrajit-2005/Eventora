const baseURL = import.meta.env.VITE_API_BASE_URL?.trim();

if (!baseURL) {
    throw new Error(
        'VITE_API_BASE_URL environment variable is required',
    );
}

export const apiConfig = {
    baseURL: baseURL.replace(/\/+$/, ''),
    timeout: 10000,
} as const;