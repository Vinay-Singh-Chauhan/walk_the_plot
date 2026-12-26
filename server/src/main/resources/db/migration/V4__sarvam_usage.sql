-- Daily Sarvam spend per product, for the daily spending cap (C5).
-- One row per IST day and product; calls add to it with an atomic upsert.
-- Holds only counts and money: no audio, transcript, location or key.
CREATE TABLE sarvam_usage (
    day           date          NOT NULL,
    product       text          NOT NULL
        CHECK (product IN ('SPEECH_TO_TEXT', 'DECISION', 'CHAT', 'TEXT_TO_SPEECH')),
    units         bigint        NOT NULL DEFAULT 0 CHECK (units >= 0),
    estimated_inr numeric(14, 6) NOT NULL DEFAULT 0 CHECK (estimated_inr >= 0),
    updated_at    timestamptz   NOT NULL DEFAULT now(),
    PRIMARY KEY (day, product)
);
