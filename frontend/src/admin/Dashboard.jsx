import React from "react";
import {
  Icon,
  useResource,
  ResourceState,
  records,
  urgent,
  statusOf,
  Badge,
} from "./ui";
export default function Dashboard() {
  const stats = useResource("/admin/stats"),
    bookings = useResource("/api/admin/fetch_bookings");
  const all = records(bookings.data);
  const pending = all.filter((a) => statusOf(a) === "pending");
  const queue = [...pending]
    .sort((a, b) => Number(urgent(b)) - Number(urgent(a)))
    .slice(0, 5);
  return (
    <>
      <div className="za-page-heading">
        <div>
          <p className="za-eyebrow">Your clinic at a glance</p>
          <h1>
            A little clarity.
            <br />
            More room for care.
          </h1>
          <p>Welcome to your ZenTail workspace.</p>
        </div>
        <a href="/admin/bookings" className="za-btn">
          Manage appointments <Icon name="arrow" size={17} />
        </a>
      </div>
      <ResourceState resource={stats}>
        <section className="za-metrics" aria-label="Clinic activity">
          {[
            [
              "Appointments",
              stats.data?.total_bookings,
              "calendar",
              "All recorded bookings",
            ],
            [
              "Needs urgent review",
              stats.data?.emergency_count,
              "paw",
              "Keyword-flagged appointments",
            ],
            ["Products", stats.data?.products, "box", "In your public catalog"],
            [
              "Breed profiles",
              stats.data?.breeds,
              "paw",
              "Available to pet owners",
            ],
          ].map(([label, count, icon, caption]) => (
            <article className="za-metric" key={label}>
              <div className="za-row">
                <span>{label}</span>
                <Icon name={icon} />
              </div>
              <strong>
                {count === undefined
                  ? "—"
                  : Number(count).toLocaleString("en-IN")}
              </strong>
              <small>{caption}</small>
            </article>
          ))}
        </section>
      </ResourceState>
      <div className="za-dashboard-grid">
        <section className="za-panel">
          <div className="za-panel-heading">
            <div>
              <p className="za-eyebrow">Next up</p>
              <h2>Awaiting your care</h2>
            </div>
            <a href="/admin/bookings?status=pending" className="za-text-btn">
              View queue <Icon name="arrow" size={16} />
            </a>
          </div>
          <ResourceState
            resource={bookings}
            empty={!queue.length}
            emptyText="The pending queue is clear"
          >
            {queue.map((a) => (
              <a
                className="za-queue-item"
                key={a._id}
                href="/admin/bookings?status=pending"
              >
                <span
                  className={`za-queue-avatar ${urgent(a) ? "za-queue-urgent" : ""}`}
                >
                  {(a.pet_name || "P")[0]}
                </span>
                <div>
                  <strong>{a.pet_name}</strong>
                  <span>
                    {a.owner_name} · {a.clinic_name}
                  </span>
                </div>
                <div className="za-queue-time">
                  <span>
                    {a.date} · {a.time}
                  </span>
                  <Badge status={urgent(a) ? "urgent" : "pending"} />
                </div>
                <Icon name="arrow" size={17} />
              </a>
            ))}
          </ResourceState>
        </section>
        <aside className="za-care-note">
          <Icon name="paw" size={42} />
          <p className="za-eyebrow">A thoughtful next step</p>
          <h2>
            Good care starts
            <br />
            with a clear queue.
          </h2>
          <p>
            Review appointment reasons, confirm the next visit, and keep pet
            owners informed.
          </p>
          <a href="/admin/bookings" className="za-btn">
            Open appointments <Icon name="arrow" size={17} />
          </a>
          <div className="za-care-line" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </aside>
      </div>
      <section className="za-panel za-traffic">
        <div className="za-panel-heading">
          <div>
            <p className="za-eyebrow">Community activity</p>
            <h2>Visits to ZenTail</h2>
          </div>
          <a href="/admin/analytics" className="za-text-btn">
            Explore analytics <Icon name="arrow" size={16} />
          </a>
        </div>
        <ResourceState resource={stats}>
          <div className="za-traffic-values">
            {[
              ["Past 24 hours", stats.data?.visit_daily],
              ["Past 30 days", stats.data?.visit_monthly],
              ["Past 365 days", stats.data?.visit_yearly],
            ].map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>
                  {value === undefined
                    ? "—"
                    : Number(value).toLocaleString("en-IN")}
                </strong>
              </div>
            ))}
          </div>
        </ResourceState>
      </section>
    </>
  );
}
export function Analytics() {
  const resource = useResource("/api/admin/analytics");
  const data = resource.data || {};
  const pages = data.page_stats || [],
    events = data.event_stats || [];
  return (
    <>
      <div className="za-page-heading">
        <div>
          <p className="za-eyebrow">Community activity</p>
          <h1>Understand the journey.</h1>
          <p>Aggregate page visits and interactions across ZenTail.</p>
        </div>
        <button className="za-btn za-secondary" onClick={resource.reload}>
          Refresh
        </button>
      </div>
      <ResourceState resource={resource}>
        <div className="za-analytics-total">
          <span>Total recorded page visits</span>
          <strong>
            {Number(data.total_visits || 0).toLocaleString("en-IN")}
          </strong>
          <p>Page visits are not unique visitors.</p>
        </div>
        <div className="za-dashboard-grid">
          {[
            ["Most visited pages", pages],
            ["Recorded interactions", events],
          ].map(([title, rows]) => (
            <section className="za-panel" key={title}>
              <div className="za-panel-heading">
                <h2>{title}</h2>
              </div>
              {rows.length ? (
                rows.map((row, i) => (
                  <div className="za-bar-row" key={i}>
                    <div>
                      <strong>
                        {typeof row._id === "object"
                          ? `${row._id?.type || "Event"} · ${row._id?.label || "Unlabelled"}`
                          : row._id || "Unknown page"}
                      </strong>
                      <span>{row.count}</span>
                    </div>
                    <div className="za-bar-track">
                      <span
                        style={{
                          width: `${Math.max(1, (100 * Number(row.count)) / Math.max(1, ...rows.map((x) => Number(x.count))))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="za-state">No activity recorded yet.</div>
              )}
            </section>
          ))}
        </div>
      </ResourceState>
    </>
  );
}
