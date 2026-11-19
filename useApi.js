import { useAuth } from "@clerk/react";

const API_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export default function useApi() {
  const { getToken } = useAuth();

  const request = async (endpoint, options = {}) => {
    // Get the current Clerk session token
    const token = await getToken();

    if (!token) {
      throw new Error("Please sign in before calling the API.");
    }

    // Create request headers
    const headers = new Headers(options.headers);

    // Send Clerk token with EVERY API request
    headers.set("Authorization", `Bearer ${token}`);

    if (
      options.body &&
      !(options.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }

    // Send request to backend
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `API Error ${response.status}: ${errorText}`
      );
    }

    if (response.status === 204) {
      return null;
    }

    return response.json();
  };

  return {
    get: (url) => request(url),

    post: (url, data) =>
      request(url, {
        method: "POST",
        body: JSON.stringify(data),
      }),

    put: (url, data) =>
      request(url, {
        method: "PUT",
        body: JSON.stringify(data),
      }),

    delete: (url) =>
      request(url, {
        method: "DELETE",
      }),
  };
}