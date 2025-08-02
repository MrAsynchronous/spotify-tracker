-- SQL functions to run in Supabase SQL Editor

-- Function to increment refresh attempts atomically
CREATE OR REPLACE FUNCTION increment_refresh_attempts()
RETURNS INTEGER AS $$
BEGIN
    -- This will be used in an UPDATE statement like:
    -- UPDATE spotify_active_tokens SET refresh_attempts = increment_refresh_attempts()
    -- Supabase will handle the increment automatically
    RETURN COALESCE(refresh_attempts, 0) + 1;
END;
$$ LANGUAGE plpgsql;

-- Function to increment tracks logged count
CREATE OR REPLACE FUNCTION increment_tracks_logged()
RETURNS INTEGER AS $$
BEGIN
    RETURN COALESCE(total_tracks_logged, 0) + 1;
END;
$$ LANGUAGE plpgsql;

-- Function to increment consecutive errors
CREATE OR REPLACE FUNCTION increment_consecutive_errors()
RETURNS INTEGER AS $$
BEGIN
    RETURN COALESCE(consecutive_errors, 0) + 1;
END;
$$ LANGUAGE plpgsql;