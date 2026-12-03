// Field schemas for each kind of vault item.
// secret: masked by default · copy: show copy button · generate: offer password generator
export const ITEM_TYPES = {
  login: {
    label: 'Login',
    plural: 'Logins',
    icon: '🔑',
    fields: [
      { key: 'username', label: 'Username / Email', copy: true },
      { key: 'password', label: 'Password', secret: true, copy: true, generate: true, mono: true },
      { key: 'url', label: 'Website', url: true, placeholder: 'https://' },
      { key: 'notes', label: 'Notes', multiline: true },
    ],
  },
  card: {
    label: 'Credit Card',
    plural: 'Credit Cards',
    icon: '💳',
    fields: [
      { key: 'cardholder', label: 'Cardholder name', copy: true },
      { key: 'number', label: 'Card number', secret: true, copy: true, mono: true, format: 'card' },
      { key: 'expiry', label: 'Expiry', copy: true, placeholder: 'MM/YY' },
      { key: 'cvv', label: 'CVV / Security code', secret: true, copy: true, mono: true },
      { key: 'pin', label: 'PIN', secret: true, copy: true, mono: true },
      { key: 'issuer', label: 'Issuer / Bank' },
      { key: 'notes', label: 'Notes', multiline: true },
    ],
  },
  token: {
    label: 'Token / API Key',
    plural: 'Tokens',
    icon: '🎫',
    fields: [
      { key: 'service', label: 'Service' },
      { key: 'token', label: 'Token / Key', secret: true, copy: true, mono: true, generate: true },
      { key: 'secret', label: 'Secret (optional)', secret: true, copy: true, mono: true },
      { key: 'expires', label: 'Expires', inputType: 'date' },
      { key: 'notes', label: 'Notes', multiline: true },
    ],
  },
  note: {
    label: 'Secure Note',
    plural: 'Secure Notes',
    icon: '📝',
    fields: [{ key: 'content', label: 'Note', multiline: true, rows: 14, copy: true }],
  },
};

export function itemSubtitle(item) {
  const f = item.fields || {};
  switch (item.type) {
    case 'login':
      return f.username || hostOf(f.url) || '';
    case 'card': {
      const digits = (f.number || '').replace(/\D/g, '');
      return digits ? `•••• ${digits.slice(-4)}` : f.issuer || '';
    }
    case 'token':
      return f.service || '';
    case 'note':
      return 'Secure note';
    default:
      return '';
  }
}

export function hostOf(url) {
  if (!url) return '';
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname;
  } catch {
    return url;
  }
}

export function formatCardNumber(value) {
  const digits = value.replace(/\s+/g, '');
  return /^\d+$/.test(digits) ? digits.replace(/(.{4})/g, '$1 ').trim() : value;
}
