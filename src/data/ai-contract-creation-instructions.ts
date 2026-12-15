import templateVersion from './bulk-template-version.json';
import aiInstructionsSource from './contract-creation-ai-instructions.md?raw';

export const BULK_CONTRACT_TEMPLATE_VERSION = templateVersion.version;
export const CONTRACT_CREATION_AGENT_INSTRUCTIONS_VERSION = templateVersion.aiInstructionsVersion;
export const CONTRACT_CREATION_AGENT_INSTRUCTIONS = aiInstructionsSource
  .replaceAll('{{INSTRUCTIONS_VERSION}}', CONTRACT_CREATION_AGENT_INSTRUCTIONS_VERSION)
  .replaceAll('{{TEMPLATE_VERSION}}', BULK_CONTRACT_TEMPLATE_VERSION);

export const CONTRACT_CREATION_AGENT_STARTERS = [
  'I want to create one contract draft. Ask me for the missing details and fill the template.',
  'I have several contracts to create. Help me prepare one Excel row per contract.',
  'Extract the contract details from this document into the Connect Contracts template and list what is still missing.',
];

export const COPILOT_URL = 'https://copilot.cloud.microsoft/';
