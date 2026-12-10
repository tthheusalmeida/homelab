import { Button } from '#ui/button';

export interface Choice<Id extends string> {
  id: Id;
  label: string;
}

/** Escolha de uma opção entre poucas, em botões lado a lado (tema, idioma...). */
export function ChoiceButtons<Id extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: readonly Choice<Id>[];
  value: Id | null;
  onChange: (id: Id) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex w-fit gap-1">
      {choices.map((choice) => (
        <Button
          key={choice.id}
          type="button"
          role="radio"
          aria-checked={value === choice.id}
          variant={value === choice.id ? 'default' : 'outline'}
          size="xs"
          onClick={() => onChange(choice.id)}
        >
          {choice.label}
        </Button>
      ))}
    </div>
  );
}
