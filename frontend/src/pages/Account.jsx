import { useState } from "react";
import { CalendarDays, LogOut, Pencil, Plus } from "lucide-react";
import { api } from "../lib/api";
import { useResource } from "../lib/useResource";
import { groups } from "../lib/pets";
import {
  Dialog,
  Empty,
  ErrorNotice,
  Pet,
  Resource,
  SpeciesOptions,
} from "../components/Common";

function EditPet({ pet, close, onSave }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [remove, setRemove] = useState(false);
  const title = remove ? "Remove pet" : pet.id ? "Edit pet" : "Add a pet";
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api("/api/pets" + (pet.id ? "/" + pet.id : ""), {
        method: remove ? "DELETE" : pet.id ? "PUT" : "POST",
        body: remove
          ? undefined
          : Object.fromEntries(new FormData(e.currentTarget)),
      });
      onSave();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }
  return (
    <Dialog title={title} close={close}>
      <form onSubmit={submit} className="form">
        <h2>{title}</h2>
        {remove ? (
          <p>
            Remove {pet.name} from your account? Your previous visit records
            will stay in your history.
          </p>
        ) : (
          <>
            <label>
              Pet name
              <input
                name="name"
                maxLength={90}
                defaultValue={pet.name}
                required
              />
            </label>
            <label>
              Pet type
              <select name="species" defaultValue={pet.species || ""} required>
                <option value="" disabled>
                  Choose pet
                </option>
                <SpeciesOptions />
              </select>
            </label>
            <label>
              Breed or species (optional)
              <input name="breed" maxLength={150} defaultValue={pet.breed} />
            </label>
          </>
        )}
        <ErrorNotice error={error} />
        <div className="actions">
          <button className="btn" disabled={busy}>
            {remove ? "Confirm removal" : "Save pet"}
          </button>
          {pet.id && (
            <button
              type="button"
              className="text danger"
              disabled={busy}
              onClick={() => setRemove(!remove)}
            >
              {remove ? "Go back" : "Remove pet"}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}

export default function Account({ user, clinics, zone }) {
  const pets = useResource("/api/pets"),
    visits = useResource("/api/my-appointments");
  const [edit, setEdit] = useState(null),
    [cancel, setCancel] = useState(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function action(path) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await api(path, { method: "POST" });
      if (path.endsWith("/logout")) location.replace("/");
      else {
        setCancel(null);
        visits.reload();
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="wrap page account">
      <div className="section-top">
        <h1>My pets</h1>
        <button
          className="text"
          disabled={busy}
          onClick={() => action("/api/user/logout")}
        >
          <LogOut size={18} />
          Log out
        </button>
      </div>
      {!cancel && <ErrorNotice error={error} />}
      <Resource state={pets}>
        <div className="pets">
          {pets.data?.map((p) => (
            <article key={p.id}>
              <Pet species={p.species} />
              <div>
                <h2>{p.name}</h2>
                <p>{p.breed || groups[p.species]?.[1] || "Other"}</p>
                {groups[p.species] && (
                  <a className="text" href={"/care?pet=" + p.species}>
                    Care guides
                  </a>
                )}
              </div>
              <button
                className="edit"
                aria-label={"Edit " + p.name}
                onClick={() => setEdit(p)}
              >
                <Pencil size={18} />
              </button>
            </article>
          ))}
          <button className="add text" onClick={() => setEdit({})}>
            <Plus size={18} />
            Add a pet
          </button>
        </div>
      </Resource>
      <div className="section-top">
        <h2>My visits</h2>
        <a className="btn" href="/vet-locator">
          <CalendarDays size={18} />
          Find a clinic
        </a>
      </div>
      <Resource state={visits}>
        {visits.data?.length ? (
          visits.data.map((visit) => {
            const clinic = clinics.find((c) => c.id === visit.clinic_id);
            return (
              <article className="visit" key={visit._id}>
                <div>
                  <span className={"badge " + visit.status}>
                    {visit.status}
                  </span>
                  <h3>
                    {visit.pet_name} · {visit.clinic_name}
                  </h3>
                  <p>
                    {visit.date} · {visit.time}{" "}
                    {zone === "Asia/Kolkata" ? "IST" : zone}
                  </p>
                  <p>{visit.reason}</p>
                  {visit.status === "pending" && (
                    <small>Waiting for staff to confirm with the clinic.</small>
                  )}
                  {visit.cancel_reason && <p>{visit.cancel_reason}</p>}
                </div>
                <div className="actions">
                  {clinic && (
                    <a className="text" href={"tel:" + clinic.phone}>
                      Call clinic
                    </a>
                  )}
                  {visit.status === "pending" && (
                    <button
                      className="text danger"
                      onClick={() => {
                        setError("");
                        setCancel(visit);
                      }}
                    >
                      Withdraw request
                    </button>
                  )}
                </div>
              </article>
            );
          })
        ) : (
          <Empty>Your visit requests will appear here.</Empty>
        )}
      </Resource>
      <p className="account-note">Signed in as {user.email}</p>
      {edit && (
        <EditPet
          pet={edit}
          close={() => setEdit(null)}
          onSave={() => {
            pets.reload();
            setEdit(null);
          }}
        />
      )}
      {cancel && (
        <Dialog
          title="Withdraw request"
          close={() => {
            setError("");
            setCancel(null);
          }}
        >
          <h2>Withdraw request?</h2>
          <p>
            Cancel the pending request for {cancel.pet_name} on {cancel.date}?
          </p>
          <ErrorNotice error={error} />
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              action("/api/appointments/" + cancel._id + "/cancel")
            }
          >
            Confirm withdrawal
          </button>
        </Dialog>
      )}
    </section>
  );
}
