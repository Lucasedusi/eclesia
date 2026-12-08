export type UserFinanceAssignment = {
  accessId: string;
  unitId: string | null;
  units: { id: string; name: string }[];
};
