export const EXPENSE_CATEGORIES = [
  'software',
  'contractors',
  'office',
  'marketing',
  'travel',
  'meals',
  'utilities',
  'equipment',
  'professional_services',
  'taxes',
  'other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  software: 'Software',
  contractors: 'Contractors',
  office: 'Office',
  marketing: 'Marketing',
  travel: 'Travel',
  meals: 'Meals',
  utilities: 'Utilities',
  equipment: 'Equipment',
  professional_services: 'Professional services',
  taxes: 'Taxes',
  other: 'Other',
};

export function expenseCategoryLabel(value: string): string {
  return EXPENSE_CATEGORY_LABELS[value as ExpenseCategory] ?? value.replace(/_/g, ' ');
}
