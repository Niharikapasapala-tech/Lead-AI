import React, { useState } from "react";

import {
  Show,
  SignInButton,
  UserButton,
  useAuth,
} from "@clerk/react";

import useApi from "./api/useApi";

export default function App() {
  const { userId, getToken, isLoaded } = useAuth();
  const api = useApi();

  const [result, setResult] = useState(
    "Waiting for API request..."
  );

  const [loading, setLoading] = useState(false);

  // Check real Clerk token
  const checkToken = async () => {
    try {
      const token = await getToken();

      setResult(
        token
          ? "SUCCESS: Real Clerk token generated!"
          : "No active Clerk session."
      );
    } catch (error) {
      setResult(error.message);
    }
  };

  // Test GET request
  const testGet = async () => {
    setLoading(true);

    try {
      const data = await api.get("/api/me/");
      setResult(JSON.stringify(data, null, 2));
    } catch (error) {
      setResult(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Test POST request
  const testPost = async () => {
    setLoading(true);

    try {
      const data = await api.post("/api/test/", {
        message: "Lead AI API request",
      });

      setResult(JSON.stringify(data, null, 2));
    } catch (error) {
      setResult(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isLoaded) {
    return <h2>Loading Clerk...</h2>;
  }

  return (
    <div className="app">
      <header className="navbar">
        <h2>Lead AI</h2>

        <Show when="signed-out">
          <SignInButton mode="modal">
            <button>Sign In</button>
          </SignInButton>
        </Show>

        <Show when="signed-in">
          <UserButton />
        </Show>
      </header>

      <Show when="signed-in">
        <main className="dashboard">
          <h1>Clerk Authentication</h1>
          <p>Frontend — AI Experience</p>

          <section className="card">
            <h3>Authentication Status</h3>

            <p className="success">
              ● User Authenticated
            </p>

            <p>User ID: {userId}</p>
            <p>Authentication: Clerk</p>
            <p>API Authorization: Bearer Token</p>
          </section>

          <section className="card">
            <h2>API Testing</h2>

            <button onClick={checkToken}>
              Check Clerk Token
            </button>

            <button onClick={testGet} disabled={loading}>
              Test GET API
            </button>

            <button onClick={testPost} disabled={loading}>
              Test POST API
            </button>

            <div className="result">
              <h3>API Response</h3>

              <pre>
                {loading ? "Sending request..." : result}
              </pre>
            </div>
          </section>
        </main>
      </Show>

      <Show when="signed-out">
        <div className="login">
          <h1>Welcome to Lead AI</h1>
          <p>Sign in to access your application.</p>

          <SignInButton mode="modal">
            <button>Sign In to Lead AI</button>
          </SignInButton>
        </div>
      </Show>
    </div>
  );
}