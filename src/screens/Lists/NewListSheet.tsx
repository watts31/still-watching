import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { navigate } from '../../lib/router';
import { useLibrary } from '../../state/library';

export function NewListSheet({ onClose }: { onClose: () => void }) {
  const lib = useLibrary();
  const [name, setName] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const id = lib.createList(name);
    onClose();
    navigate({ name: 'list', id });
  };
  return (
    <Sheet title="New list" onClose={onClose}>
      <form className="new-list" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="list-name">
          List name
        </label>
        <input
          id="list-name"
          className="text-input"
          placeholder="e.g. Comfort shows"
          value={name}
          maxLength={60}
          autoFocus
          onChange={(e) => setName(e.target.value)}
        />
        <Button variant="primary" type="submit" disabled={!name.trim()}>
          Create
        </Button>
      </form>
    </Sheet>
  );
}
