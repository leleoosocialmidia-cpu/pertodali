// O que o plano grátis inclui; o Premium libera o restante. Preços previstos: o pagamento online ainda não existe.
export const FREE = { assistantTries: 2, itineraryDays: 3, savedItineraries: 3 } as const;
export const MAX_ITINERARY_DAYS = 7;
export const PRICES = { monthly: 14.9, yearly: 89.9 } as const;

export const maxDays = (premium: boolean) => (premium ? MAX_ITINERARY_DAYS : FREE.itineraryDays);
