import type { Booking } from '../domain/booking.ts'
import type { BookingStore } from '../application/booking-service.ts'

// Le stockage en mémoire
export function createMemoryStore(): BookingStore {
  const bookings = new Map<string, Booking>()
  return {
    save(booking) {
      bookings.set(booking.id, booking)
    },
    find(id) {
      return bookings.get(id)
    },
    countTaken(eventId) {
      let taken = 0
      for (const b of bookings.values()) {
        if (b.eventId === eventId && b.status === 'CONFIRMED') taken += b.quantity
      }
      return taken
    },
  }
}