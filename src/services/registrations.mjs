import { transaction, getEvent, registrationCount, findRegistration, insertRegistration, getRegistration, deleteRegistration, getUserRegistrations } from '../data/db.mjs';
export class RegistrationError extends Error {
 constructor(name,message,status) { super(message); this.name=name; this.status=status; }
}
const fail=(name,message,status)=>{throw new RegistrationError(name,message,status);};
function identity(userId) { if (!Number.isSafeInteger(userId) || userId<1) fail('Unauthenticated','Sign in first',401); }
function identifier(id) { if (!Number.isSafeInteger(id) || id<1) fail('InvalidInput','Choose a valid lab session or booking',422); }
export function reservePlace(db,userId,eventId) {
 identity(userId); identifier(eventId);
 return transaction(db,async (connection)=> {
  const event=await getEvent(connection,eventId);
  if (!event) fail('NotFound','Lab session not found',404);
  if (event.start_at<=new Date().toISOString()) fail('EventPast','This lab session has already started',409);
  if (await findRegistration(connection,userId,eventId)) fail('AlreadyRegistered','You already booked this session',409);
  // Capacity rule: the transaction serializes this check with the insert.
  if (await registrationCount(connection,eventId)>=event.capacity) fail('EventFull','This lab session is fully booked',409);
  return await insertRegistration(connection,userId,eventId);
 });
}
export function cancelReservation(db,userId,id) {
 identity(userId); identifier(id);
 return transaction(db,async (connection)=>{
  const registration=await getRegistration(connection,id);
  if (!registration) fail('NotFound','Booking not found',404);
  if (registration.user_id!==userId) fail('NotOwner','Only the booking owner may cancel',403);
  await deleteRegistration(connection,id);
 });
}
export function myRegistrations(db,userId) { identity(userId); return getUserRegistrations(db,userId); }
