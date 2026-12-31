/** Login recusado ou expirado: só o usuário pode resolver, reconectando. */
export class AuthError extends Error {}

/** A nuvem não respondeu ou respondeu com erro; vale tentar de novo depois. */
export class RemoteError extends Error {}
