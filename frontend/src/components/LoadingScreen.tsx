export default function LoadingScreen({ message }: { message: string }) {
  return (
    <main className="loading-screen" role="status" aria-live="polite">
      <div className="loading-content">
        <img src="/surge-logo.png" alt="Surge" />
        <span className="loading-spinner" aria-hidden="true" />
        <p>{message}</p>
      </div>
      <div className="loading-progress" aria-hidden="true" />
    </main>
  );
}
