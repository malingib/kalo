import AcceptTenantInvitationClient from "./AcceptTenantInvitationClient";

export default function AcceptTenantInvitationPage({ searchParams }: { searchParams: { token?: string } }) {
  return <AcceptTenantInvitationClient token={searchParams.token ?? ""} />;
}
