import {
  BookingError, checkBookable, checkCancellable, checkOwner, checkQuantity, checkSeats,
  type Booking, type Event,
} from '../domain/booking.ts'

// Ce dont on a besoin pour stocker, sans dire comment c'est fait
export interface BookingStore {
  save(booking: Booking): void
  find(id: string): Booking | undefined
  countTaken(eventId: string): number
}

interface Deps {
  now: () => Date
  nextId: () => string
  findEvent: (eventId: string) => Promise<Event | null>
}

export function createBookingService(deps: Deps, store: BookingStore) {
  return {
    async reserve(cmd: { eventId: string; userId: string; quantity: number }) {
      checkQuantity(cmd.quantity)
      const event = await deps.findEvent(cmd.eventId)
      if (!event) throw new BookingError('event-not-found')

      // ⚠️ Aucun await à partir d'ici, sinon la survente revient
      const now = deps.now()
      checkBookable(event, now)
      checkSeats(event, store.countTaken(event.id), cmd.quantity)
      const booking: Booking = {
        id: deps.nextId(),
        eventId: event.id,
        userId: cmd.userId,
        quantity: cmd.quantity,
        totalCents: event.priceCents * cmd.quantity,
        currency: event.currency,
        status: 'CONFIRMED',
        createdAt: now,
        cancelledAt: null,
      }
      store.save(booking)
      return structuredClone(booking)
    },

    async cancel(cmd: { bookingId: string; userId: string }) {
      const booking = checkOwner(store.find(cmd.bookingId), cmd.userId)
      const event = await deps.findEvent(booking.eventId)
      if (!event) throw new BookingError('event-not-found')

      // ⚠️ Aucun await à partir d'ici
      const now = deps.now()
      checkCancellable(booking, event, now)
      booking.status = 'CANCELLED'
      booking.cancelledAt = now
      store.save(booking)
      return structuredClone(booking)
    },

    async get(query: { bookingId: string; userId: string }) {
      return structuredClone(checkOwner(store.find(query.bookingId), query.userId))
    },
  }
}