import { useUser, useClerk } from "@clerk/react";

export default function ProfilePage() {
  const { user, isLoaded } = useUser();
  const { openUserProfile, signOut } = useClerk();

  if (!isLoaded) return <div style={{padding: 40}}>Loading...</div>;
  if (!user) return <div style={{padding: 40}}>No user</div>;

  return (
    <div style={{padding: 40}}>
      <h1>Profile</h1>
      <p>Name: {user.fullName}</p>
      <p>Email: {user.primaryEmailAddress?.emailAddress}</p>

      <br />
      <button
        onClick={() => openUserProfile()}
        style={{padding: "10px 20px", cursor: "pointer"}}
      >
        Change Password
      </button>

      <br /><br />
      <button onClick={() => signOut()} style={{padding: "10px 20px", cursor: "pointer"}}>
        Logout
      </button>
    </div>
  );
}