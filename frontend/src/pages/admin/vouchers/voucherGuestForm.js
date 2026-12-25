export const blankRoom = { guestIds: [], category: "", mealType: "" };

export function initialGuestAllocation(voucher) {
  if (!voucher) {
    return {
      guests: [{ id: 1, fullName: "", type: "adult" }],
      rooms: [],
    };
  }
  if (voucher.guests?.length) {
    return { guests: voucher.guests, rooms: voucher.rooms.map((room, key) => ({ ...room, key })) };
  }
  // Older records stored room occupancy and could name only one person per room.
  const guests = [];
  const rooms = voucher.rooms.map((room, key) => {
    const types = [["adult", room.adults], ["child", room.children], ["infant", room.infants]];
    const usedTypes = types.filter(([, total]) => total > 0);
    const occupancy = usedTypes.reduce((sum, [, total]) => sum + total, 0);
    const type = usedTypes.length === 1 ? usedTypes[0][0] : "";
    const guestIds = Array.from({ length: Math.max(occupancy, room.guestNames.length) }, (_, index) => {
      const id = guests.length + 1;
      guests.push({ id, fullName: room.guestNames[index] ?? "", type });
      return id;
    });
    return { ...room, key, guestIds };
  });
  return { guests, rooms };
}
