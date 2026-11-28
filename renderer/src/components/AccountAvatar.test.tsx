import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AccountAvatar } from './AccountAvatar';

describe('AccountAvatar', () => {
  it('when there is a photo, should show it', () => {
    const { container } = render(
      <AccountAvatar name="Ana Souza" email="a@b.c" photoUrl="https://foto.test/a.jpg" />,
    );

    expect(container.querySelector('img')).toHaveAttribute('src', 'https://foto.test/a.jpg');
  });

  it('when there is no photo, should show the initials of the name', () => {
    const { container } = render(<AccountAvatar name="Ana Souza" email="a@b.c" photoUrl={null} />);

    expect(container).toHaveTextContent('AS');
    expect(container.querySelector('img')).toBeNull();
  });

  it('when the photo fails to load, should fall back to the initials', () => {
    const { container } = render(
      <AccountAvatar name="Ana Souza" email="a@b.c" photoUrl="https://foto.test/x.jpg" />,
    );

    fireEvent.error(container.querySelector('img')!);

    expect(container).toHaveTextContent('AS');
  });

  it('when the account is Pro, should put the crown sticker on the top right corner of the hexagon', () => {
    const { container } = render(
      <AccountAvatar name="Ana Souza" email="a@b.c" photoUrl={null} premium />,
    );

    const crown = container.querySelector('[data-slot=premium-crown]');

    expect(crown).not.toBeNull();
    // virada para a esquerda, a 30° como a aresta superior direita do hexágono
    expect(crown).toHaveClass('-rotate-[30deg]');
    // à esquerda do vértice de cima do hexágono (que fica a 50% da largura), junto ao topo
    const left = Number(/left-\[(\d+)%\]/.exec(crown?.className ?? '')?.[1]);
    const top = Number(/top-\[(\d+)%\]/.exec(crown?.className ?? '')?.[1]);

    expect(left).toBeLessThan(50);
    expect(top).toBeLessThan(15);
    expect(crown?.querySelectorAll('img')).toHaveLength(2);
  });

  it('when drawing the hexagon, should use the accent color of the app and not the fixed cyan', () => {
    const { container } = render(<AccountAvatar name="Ana Souza" email="a@b.c" photoUrl={null} />);

    expect(container.querySelector('.bg-primary')).not.toBeNull();
    expect(container.querySelector('.bg-brand')).toBeNull();
    expect(container.querySelector('.text-primary')).toHaveTextContent('AS');
  });

  it('when the account is not Pro, should show no crown', () => {
    const { container } = render(<AccountAvatar name="Ana Souza" email="a@b.c" photoUrl={null} />);

    expect(container.querySelector('[data-slot=premium-crown]')).toBeNull();
  });

  it('when there is no name, should use the first letter of the email', () => {
    const { container } = render(<AccountAvatar name={null} email="ana@exemplo.com" photoUrl={null} />);

    expect(container).toHaveTextContent('A');
  });
});
