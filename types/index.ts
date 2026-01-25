export type DayStatus = "green" | "yellow" | "red";

export type DayAvailability = {
  date: string;
  booked: number;
  capacity: number;
  status: DayStatus;
};

export type SlotStatus = "available" | "booked" | "disabled";

export type Slot = {
  time: string; // "HH:MM"
  status: SlotStatus;
};
