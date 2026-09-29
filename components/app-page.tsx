import { IdentityError } from "@/lib/identity";
import SmartKartApp, { type View } from "./smartkart-app";
import { pageMember } from "@/db/context";
import { canOperate } from "@/db/foundation";
import { chatGPTSignInPath, chatGPTSignOutPath } from "@/app/chatgpt-auth";

export async function AppPage({ view }: { view: View }) {
  let member;
  try {
    member = await pageMember();
  } catch (error) {
    console.error("SmartKart account unavailable", error);
    return (
      <AccessMessage
        title={
          error instanceof IdentityError
            ? "Please sign in again."
            : "Your workspace is temporarily unavailable."
        }
        resetSignIn={error instanceof IdentityError}
        message="We could not load your account permissions. Please refresh in a moment."
      />
    );
  }
  const publicView = ["shop", "map", "catalogue", "account", "lists"].includes(
    view,
  );
  const allowed =
    publicView ||
    (view === "team"
      ? member?.role === "admin"
      : canOperate(member?.role ?? "guest"));
  if (!allowed)
    return (
      <AccessMessage
        title={member ? "Staff access required." : "Welcome to SmartKart."}
        message={
          member
            ? "Your account can use the shopper tools. The store administrator controls staff access."
            : "Continue shopping as a guest, or sign in to open your member account or staff workspace."
        }
        signIn={!member}
      />
    );
  return (
    <SmartKartApp
      view={view}
      initialViewer={{
        role: member?.role ?? "guest",
        account: member
          ? { id: member.id, name: member.name, email: member.email }
          : null,
        shopperMode: member ? "member" : "guest",
        listRevision: 0,
      }}
      signInLink={
        <a
          href={chatGPTSignInPath("/account")}
          target="_top"
          className="button primary"
        >
          Sign in
        </a>
      }
      signOutHref={chatGPTSignOutPath("/shop")}
    />
  );
}
function AccessMessage({
  title,
  message,
  signIn = false,
  resetSignIn = false,
}: {
  title: string;
  message: string;
  signIn?: boolean;
  resetSignIn?: boolean;
}) {
  return (
    <main className="access-gate">
      <section>
        <img src="/favicon.svg" width="48" height="48" alt="SmartKart" />
        <p className="eyebrow">SMARTKART</p>
        <h1>{title}</h1>
        <p>{message}</p>
        <div>
          <a
            href={resetSignIn ? chatGPTSignOutPath("/shop") : "/shop"}
            className="button primary"
          >
            {resetSignIn ? "Sign out and retry" : "Continue as guest"}
          </a>
          {signIn ? (
            <a
              href={chatGPTSignInPath("/")}
              target="_top"
              className="button secondary"
            >
              Sign in
            </a>
          ) : (
            <a href="/account" className="button secondary">
              My account
            </a>
          )}
        </div>
        <small>
          Trolley access remains free. Hardware operations are still simulated
          in this pilot.
        </small>
      </section>
    </main>
  );
}
