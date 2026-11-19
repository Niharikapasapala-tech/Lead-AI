
import { useClerk, useUser } from "@clerk/react"
import UserAvatar from "./UserAvatar";

export default function AppHeader() {
  const { signOut } = useClerk();
  const { isLoaded, isSignedIn } = useUser();

  const handleSignOut = async () => {
    await signOut({
      redirectUrl: "/",
    });
  };

  return (
    <header className="app-header">
      <h2>My Application</h2>

      {isLoaded && isSignedIn && (
        <div className="header-user">
          <UserAvatar />

          <button onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      )}
    </header>
  );
}
