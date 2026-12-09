import { validate } from 'class-validator';
import { RefreshTokenDto } from './refresh-token.dto';

describe('RefreshTokenDto', () => {
  it('allows an empty body when the refresh token is provided by an HttpOnly cookie', async () => {
    const dto = Object.assign(new RefreshTokenDto(), {});

    await expect(validate(dto)).resolves.toHaveLength(0);
  });
});
