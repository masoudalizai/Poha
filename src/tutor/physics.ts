import type { Local } from "./content";

export type PhysicsGrade = 11 | 12;

export function isPhysicsGrade(grade: number): grade is PhysicsGrade {
  return grade === 11 || grade === 12;
}

export const physicsBookLabels: Record<PhysicsGrade, Local> = {
  11: ["فزیک صنف یازدهم (دری)", "د یوولسم ټولګي فزیک (دري)"],
  12: ["فزیک صنف دوازدهم (دری)", "د دولسم ټولګي فزیک (دري)"],
};

