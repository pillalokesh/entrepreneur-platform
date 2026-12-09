export const securityConfig = Object.freeze({
  supportedRoles: Object.freeze(['customer', 'entrepreneur', 'admin']),
  maxRequestIdLength: 128,
  maxUserMessageLength: 4000,
  maxCallerSubjectLength: 160,
  maxLocationQueryLength: 160,
  maxMetadataEntries: 16,
  maxMetadataStringLength: 200,
  bridgeAuthorizationScheme: 'Bearer',
});
