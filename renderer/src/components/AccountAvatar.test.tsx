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

  it('when there is no name, should use the first letter of the email', () => {
    const { container } = render(<AccountAvatar name={null} email="ana@exemplo.com" photoUrl={null} />);

    expect(container).toHaveTextContent('A');
  });
});
