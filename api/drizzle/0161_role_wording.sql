-- The app says organization everywhere.
UPDATE role SET description = 'Full access. Every organization keeps at least one owner. This role cannot be edited.' WHERE description = 'Full access. Every firm keeps at least one owner. This role cannot be edited.';
