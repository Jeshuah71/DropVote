import { Router } from "express";
import { db } from "./database.js";

import { activeRoom, loadRoom, rooms } from "./rooms.js";
import { notify } from "./events.js";
import { limit, requireDJ } from "./security.js";

// Create a collection of API routes
export const router = Router();

const songs = Router();
router.use("/rooms", rooms);
router.use("/rooms/:code/songs", loadRoom, songs);
router.use("/songs", loadRoom, songs);

// Add a new song
songs.post("/", activeRoom, limit(20), (req, res) => {
  // Extract information from the request
  const { title, artist } = req.body ?? {};

  // Validate the information
  if (
    typeof title !== "string" ||
    typeof artist !== "string" ||
    !title.trim() ||
    !artist.trim()
  ) {
    return res.status(400).json({
      error: "Title and artist are required",
    });
  }

  if (title.trim().length > 160 || artist.trim().length > 160) {
    return res.status(400).json({ error: "Title and artist must each fit in 160 characters" });
  }

  // Prepare the SQL statement
  const statement = db.prepare(`
    INSERT INTO songs (room_id, title, artist)
    SELECT ?, ?, ? WHERE NOT EXISTS (
      SELECT 1 FROM songs WHERE room_id = ? AND played = 0 AND title = ? COLLATE NOCASE AND artist = ? COLLATE NOCASE
    )
  `);

  // Execute the statement
  const result = statement.run(res.locals.room.id, title.trim(), artist.trim(), res.locals.room.id, title.trim(), artist.trim());
  if (!result.changes) return res.status(409).json({ error: "Already in the queue. Vote for the existing request." });

  notify(res.locals.room.id, "queue-updated");
  // Return the newly created song ID
  res.status(201).json({
    message: "Song added successfully",
    id: result.lastInsertRowid,
  });
});

// Retrieve all unplayed songs
songs.get("/", (req, res) => {
  // Sort songs by votes and arrival order
  const songs = db
    .prepare(
      `
    SELECT id, title, artist, votes, played, created_at
    FROM songs
    WHERE room_id = ? AND played = 0
    ORDER BY votes DESC, id ASC
  `,
    )
    .all(res.locals.room.id);

  // Send songs to the frontend
  res.json(songs);
});

// Increase a song's votes
songs.patch("/:id/vote", activeRoom, limit(30), (req, res) => {
  // Get the song ID from the URL
  const id = Number(req.params.id);

  // Validate the ID
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid ID" });
  }

  // Increment votes by one
  const result = db
    .prepare(
      `
    UPDATE songs
    SET votes = votes + 1
    WHERE room_id = ? AND id = ? AND played = 0
  `,
    )
    .run(res.locals.room.id, id);

  // Check if a song was updated
  if (result.changes === 0) {
    return res.status(404).json({
      error: "Song not found or already played",
    });
  }

  notify(res.locals.room.id, "queue-updated");
  // Confirm the vote
  res.json({ message: "Vote registered" });
});

// Mark a song as played
songs.patch("/:id/played", ...requireDJ, activeRoom, (req, res) => {
  // Extract the song ID
  const id = Number(req.params.id);

  // Validate the ID
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid ID" });
  }

  // Update the song status
  const result = db
    .prepare(
      `
    UPDATE songs
    SET played = 1
    WHERE room_id = ? AND id = ? AND played = 0
  `,
    )
    .run(res.locals.room.id, id);

  // Check whether the song was updated
  if (result.changes === 0) {
    return res.status(404).json({
      error: "Song not found or already played",
    });
  }

  notify(res.locals.room.id, "queue-updated");
  res.json({ message: "Song marked as played" });
});

// Permanently delete a song
songs.delete("/:id", ...requireDJ, activeRoom, (req, res) => {
  // Extract the song ID
  const id = Number(req.params.id);

  // Validate the ID
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid ID" });
  }

  // Remove the database record
  const result = db
    .prepare(
      `
    DELETE FROM songs
    WHERE room_id = ? AND id = ?
  `,
    )
    .run(res.locals.room.id, id);

  // Check whether the song existed
  if (result.changes === 0) {
    return res.status(404).json({
      error: "Song not found",
    });
  }

  notify(res.locals.room.id, "queue-updated");
  res.json({ message: "Song deleted successfully" });
});
