export default function ResourceState({
  loading,
  error,
  reload,
  empty,
  children,
}) {
  if (loading)
    return (
      <p className="empty-state" role="status">
        Loading…
      </p>
    );
  if (error)
    return (
      <div className="empty-state" role="alert">
        <p>{error.message}</p>
        {error.status === 401 ? (
          <a href="/">Log in to continue</a>
        ) : (
          <button type="button" onClick={reload}>
            Try again
          </button>
        )}
      </div>
    );
  if (empty) return <p className="empty-state">{empty}</p>;
  return children;
}
