export function encodeTossSecretKey(): string {
  const secretKey = process.env.TOSS_SECRET_KEY!;
  return Buffer.from(`${secretKey}:`).toString('base64');
}

export async function issueBillingKey(authKey: string, customerKey: string) {
  const encodedKey = encodeTossSecretKey();

  const response = await fetch(
    'https://api.tosspayments.com/v1/billing/authorizations/issue',
    {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${encodedKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ authKey, customerKey }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Billing key issuance failed');
  }

  return response.json();
}

export async function chargeAutoPayment(
  billingKey: string,
  customerKey: string,
  amount: number,
  orderId: string,
  orderName: string
) {
  const encodedKey = encodeTossSecretKey();

  const response = await fetch(
    `https://api.tosspayments.com/v1/billing/${billingKey}`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${encodedKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        customerKey,
        amount,
        orderId,
        orderName,
      }),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Payment failed');
  }

  return response.json();
}
