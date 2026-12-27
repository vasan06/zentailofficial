import { useState } from "react";
import { History, Mail, RefreshCw, UserRound } from "lucide-react";
import { api } from "../lib/api";
import {
  ConfirmAction,
  Pager,
  Search,
  ResourceState,
  useListState,
  useResource,
} from "./ui";

const pages = {
  messages: [
    "Inbox",
    "The latest 200 contact form messages. Reply from your email app.",
    Mail,
  ],
  users: [
    "People",
    "Manage member access. Administrator accounts are protected.",
    UserRound,
  ],
  audit: [
    "Activity log",
    "The latest 100 changes to website content and messages.",
    History,
  ],
};
const formatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function action(kind, record) {
  if (kind === "messages") return "Delete";
  if (kind === "users" && record.role === "user")
    return record.disabled ? "Enable" : "Disable";
  return "";
}

export default function Operations({ kind }) {
  const [title, description, Icon] = pages[kind];
  const { query, setQuery, page, setPage } = useListState();
  const resource = useResource("/api/admin/" + kind);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const filtered = (resource.data || []).filter((row) =>
    [
      row.name,
      row.email,
      row.message,
      row.actor,
      row.action,
      row.kind,
      row.record_id,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const verb = selected && action(kind, selected);
  async function confirm() {
    await api(
      "/api/admin/" + kind + "/" + encodeURIComponent(selected.id),
      kind === "messages"
        ? { method: "DELETE" }
        : { method: "PATCH", body: { disabled: !selected.disabled } },
    );
    setNotice(
      kind === "messages"
        ? "Message deleted."
        : "Access " + verb.toLowerCase() + "d for " + selected.name + ".",
    );
    resource.reload();
  }
  return (
    <>
      <header className="za-page-heading">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <button
          className="za-btn za-secondary"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </header>
      <p className="za-notice" role="status">
        {notice}
      </p>
      <section className="za-panel">
        <div className="za-toolbar">
          <Search
            value={query}
            onChange={setQuery}
            placeholder={"Search " + title.toLowerCase()}
          />
        </div>
        <ResourceState
          resource={resource}
          empty={!filtered.length}
          emptyText={query ? "No results for this search" : "Nothing here yet"}
        >
          {filtered.slice((page - 1) * 10, page * 10).map((entry) => (
            <article key={entry.id} className="za-item">
              <span className="za-pet-mark">
                <Icon size={19} />
              </span>
              <div>
                {entry.created_at && (
                  <time className="za-muted" dateTime={entry.created_at}>
                    {formatter.format(new Date(entry.created_at))}
                  </time>
                )}
                {kind === "audit" ? (
                  <>
                    <h3>
                      {entry.kind} · {entry.action}
                    </h3>
                    <p>{entry.actor}</p>
                    <small className="za-muted">{entry.record_id}</small>
                  </>
                ) : (
                  <>
                    <h3>{entry.name}</h3>
                    {kind === "users" ? (
                      <p className="za-muted">
                        {entry.email} ·{" "}
                        {entry.role === "admin"
                          ? "Administrator"
                          : entry.disabled
                            ? "Disabled"
                            : "Active"}
                      </p>
                    ) : (
                      <>
                        <a
                          className="za-text-btn"
                          href={"mailto:" + encodeURIComponent(entry.email)}
                        >
                          {entry.email}
                        </a>
                        <p className="za-message">{entry.message}</p>
                      </>
                    )}
                  </>
                )}
              </div>
              {action(kind, entry) && (
                <button
                  className={
                    "za-btn za-secondary" +
                    (entry.disabled ? "" : " za-danger-text")
                  }
                  onClick={() => setSelected(entry)}
                >
                  {action(kind, entry)}
                </button>
              )}
            </article>
          ))}
          <Pager page={page} setPage={setPage} total={filtered.length} />
        </ResourceState>
      </section>
      {selected && (
        <ConfirmAction
          title={verb + (kind === "messages" ? " message?" : " account?")}
          action={verb}
          danger={!selected.disabled}
          onClose={() => setSelected(null)}
          onConfirm={confirm}
        >
          {kind === "messages"
            ? "Permanently delete the message from " + selected.email + "?"
            : selected.email +
              (selected.disabled
                ? " will be able to sign in again."
                : " will lose access to this account. You can restore it later.")}
        </ConfirmAction>
      )}
    </>
  );
}
