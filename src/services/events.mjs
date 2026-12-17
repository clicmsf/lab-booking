import {
  deleteEvent, getEvent, getEventAttendees, getUpcomingEvents, insertEvent,
  registrationCount, transaction, updateEvent,
} from '../data/db.mjs';
import { RegistrationError } from './registrations.mjs';

export async function listUpcomingEvents(db, user) {
  const events = await getUpcomingEvents(db);
  return events.map(({ organizer_id, ...event }) => ({
    ...event,
    can_manage: user?.role === 'organizer' && organizer_id === user.id,
  }));
}

function requireOrganizer(user) {
  if (!user) throw new RegistrationError('Unauthenticated', 'Sign in first.', 401);
  if (user.role !== 'organizer') {
    throw new RegistrationError('NotOrganizer', 'Only lab staff may manage sessions.', 403);
  }
}

function eventDetails(payload) {
  const title = typeof payload?.title === 'string' ? payload.title.trim() : '';
  const location = typeof payload?.location === 'string' ? payload.location.trim() : '';
  const date = payload?.date;
  const capacity = payload?.capacity;
  if (!title || title.length > 160 || !location || location.length > 160) {
    throw new RegistrationError('InvalidInput', 'Enter a title and location of up to 160 characters.', 422);
  }
  const timestamp = typeof date === 'string' ? Date.parse(date) : NaN;
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== date || timestamp <= Date.now()) {
    throw new RegistrationError('InvalidInput', 'Choose a future date and time.', 422);
  }
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 10000) {
    throw new RegistrationError('InvalidInput', 'Enter a capacity between 1 and 10,000.', 422);
  }
  return { title, location, date, capacity };
}

export function publishEvent(db, user, payload) {
  requireOrganizer(user);
  return insertEvent(db, user.id, eventDetails(payload));
}

function withOwnedEvent(db, user, id, action) {
  requireOrganizer(user);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new RegistrationError('InvalidInput', 'Choose a valid lab session.', 422);
  }
  return transaction(db, async (connection) => {
    const event = await getEvent(connection, id);
    if (!event) throw new RegistrationError('NotFound', 'Lab session not found.', 404);
    if (event.organizer_id !== user.id) {
      throw new RegistrationError('NotOwner', 'Only the staff member who created this session may manage it.', 403);
    }
    return action(connection);
  });
}

export function editEvent(db, user, id, payload) {
  return withOwnedEvent(db, user, id, async (connection) => {
    const fields = eventDetails(payload);
    if (fields.capacity < await registrationCount(connection, id)) {
      throw new RegistrationError('CapacityConflict', 'Capacity cannot be lower than the number of bookings.', 409);
    }
    return updateEvent(connection, id, fields);
  });
}

export function removeEvent(db, user, id) {
  return withOwnedEvent(db, user, id, (connection) => deleteEvent(connection, id));
}

export function listAttendees(db, user, id) {
  return withOwnedEvent(db, user, id, (connection) => getEventAttendees(connection, id));
}
