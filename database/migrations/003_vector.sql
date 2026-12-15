CREATE TABLE geofix.knowledge_chunk (
  chunk_id text PRIMARY KEY,
  source_id text NOT NULL REFERENCES geofix.source_document(source_id),
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  corpus_version text NOT NULL,
  source_locator text NOT NULL,
  content_hash text NOT NULL,
  text_content text NOT NULL,
  evidence_class text NOT NULL,
  embedding_model text NOT NULL,
  embedding_revision text NOT NULL,
  embedding_dimensions integer NOT NULL CHECK (embedding_dimensions > 0),
  embedding vector,
  CHECK (embedding IS NULL OR vector_dims(embedding)=embedding_dimensions)
);
CREATE INDEX chunk_filter ON geofix.knowledge_chunk(corpus_version,embedding_model,embedding_revision,embedding_dimensions);
GRANT SELECT ON geofix.knowledge_chunk TO mirqab_app;
