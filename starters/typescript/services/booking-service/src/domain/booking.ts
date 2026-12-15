// Les règles métier. Aucun import, aucun await.

export type ErrorCode =
  | 'invalid-quantity'
  | 'event-not-found'
  | 'event-not-bookable'
  | 'event-sold-out'
  | 'booking-not-found'
  | 'cancellation-too-late'
  | 'booking-already-cancelled'

export class BookingError extends Error {
  code: ErrorCode
  constructor(code: ErrorCode, message: string = code) {
    super(message)
    this.code = code
  }
}

export interface Event {
  id: string
  startsAt: Date
  capacity: number
  priceCents: number
  currency: string
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
}

export interface Booking {
  id: string
  eventId: string
  userId: string
  quantity: number
  totalCents: number
  currency: string
  status: 'CONFIRMED' | 'CANCELLED'
  createdAt: Date
  cancelledAt: Date | null
}

const MAX_SEATS = 10
const CANCEL_DELAY = 24 * 60 * 60 * 1000 // 24 h en millisecondes

// De 1 à 10 places, en nombre entier
export function checkQuantity(quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_SEATS) {
    throw new BookingError('invalid-quantity')
  }
}

// Événement publié et pas encore commencé
export function checkBookable(event: Event, now: Date) {
  if (event.status !== 'PUBLISHED' || event.startsAt <= now) {
    throw new BookingError('event-not-bookable')
  }
}

// Pas plus que la capacité
export function checkSeats(event: Event, taken: number, quantity: number) {
  const left = event.capacity - taken
  if (quantity > left) throw new BookingError('event-sold-out', `Il reste ${left} place(s)`)
}

// Personne ne voit ni n'annule la réservation d'un autre
export function checkOwner(booking: Booking | undefined, userId: string): Booking {
  if (!booking || booking.userId !== userId) throw new BookingError('booking-not-found')
  return booking
}

// Pas deux fois, et au moins 24 h avant le début
export function checkCancellable(booking: Booking, event: Event, now: Date) {
  if (booking.status === 'CANCELLED') throw new BookingError('booking-already-cancelled')
  if (event.startsAt.getTime() - now.getTime() < CANCEL_DELAY) {
    throw new BookingError('cancellation-too-late')
  }
}