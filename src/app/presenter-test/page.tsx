import PresenterBench from "./PresenterBench";

export const metadata = { title: "Test du présentateur · FriendAwards" };

/** /presenter-test?open=0.8 freezes the mouth open, to check the cut-out. */
export default async function PresenterTestPage({ searchParams }: PageProps<"/presenter-test">) {
  const { open } = await searchParams;
  const value = typeof open === "string" ? Number(open) : NaN;
  return <PresenterBench forceOpen={Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : undefined} />;
}
