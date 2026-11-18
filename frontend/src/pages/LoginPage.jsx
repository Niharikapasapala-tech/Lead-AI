
import { SignIn } from "@clerk/react";

export default function LoginPage() {
  return (
    <div className="login-page">
      <div className="login-container">
        <h2>Welcome Back</h2>
        <p>Sign in to continue to your account.</p>

        <SignIn
          routing="hash"
          fallbackRedirectUrl="/app"
          appearance={{
            elements: {
              card: "shadow-none",
              headerTitle: "text-xl font-bold",
              formButtonPrimary: "bg-blue-600 hover:bg-blue-700",
            },
          }}
        />
      </div>
    </div>
  );
}
