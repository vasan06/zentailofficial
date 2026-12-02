import { useState } from "react";
import { useResource } from "../lib/useResource";
import { imageUrl } from "../lib/urls";
import ResourceState from "../components/ResourceState";
import Modal from "../components/Modal";
export default function Breeds() {
  const resource = useResource("/api/breeds");
  const [species, setSpecies] = useState("");
  const [selected, setSelected] = useState(null);
  const breeds = (
    Array.isArray(resource.data) ? resource.data : resource.data?.breeds || []
  ).filter(
    (b) => !species || b.species?.toLowerCase() === species.toLowerCase(),
  );
  return (
    <main>
      <section className="product-filters-container">
        <div className="filter-group">
          <br />
          <label htmlFor="animal-category">Filter by Animal:</label>
          <select
            id="animal-category"
            value={species}
            onChange={(event) => setSpecies(event.target.value)}
          >
            <option value="">All Animals</option>
            {["Dog", "Cat", "Bird", "Fish", "Small Animal"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </div>
      </section>
      <section className="breeds-grid-wrapper">
        <ResourceState
          {...resource}
          empty={!breeds.length && "No breeds match the selected filter."}
        >
          <div className="breeds-grid">
            {breeds.map((breed) => (
              <button
                type="button"
                className="breed-card"
                key={breed._id ?? breed.id ?? breed.name}
                onClick={() => setSelected(breed)}
                aria-label={`Read about ${breed.name}`}
              >
                <div className="breed-card-glass">
                  <div className="breed-image">
                    <img
                      src={imageUrl(breed.image)}
                      alt={breed.name}
                      loading="lazy"
                    />
                  </div>
                  <div className="breed-info">
                    <h2 className="breed-name">{breed.name}</h2>
                    <p className="breed-species">{breed.species}</p>
                    <p className="breed-meta">
                      <strong>Life span</strong> {breed.lifespan}
                    </p>
                    <p className="breed-purpose">{breed.purpose}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </ResourceState>
      </section>
      {selected && (
        <Modal
          onClose={() => setSelected(null)}
          labelledBy="modalBreedName"
          className="breed-modal-content public-breed-dialog"
        >
          <button
            className="breed-modal-close"
            type="button"
            aria-label="Close breed details"
            onClick={() => setSelected(null)}
          >
            ×
          </button>
          <div className="breed-modal-layout">
            <div className="breed-modal-image">
              <img src={imageUrl(selected.image)} alt={selected.name} />
            </div>
            <div className="breed-modal-text">
              <h2 id="modalBreedName">{selected.name}</h2>
              <p className="modal-species">{selected.species}</p>
              <p className="modal-lifespan">Life span: {selected.lifespan}</p>
              <p className="modal-purpose">{selected.purpose}</p>
              <p className="modal-about">{selected.about}</p>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}
