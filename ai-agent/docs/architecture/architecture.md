# Proposed backend connection architecture

Customer and Entrepreneur Frontend -> Existing Application Backend -> Dedicated AI Integration Adapter -> Separate AI Agent Backend -> Central Orchestrator -> Relevant AI Agent.

The existing backend will retain user authentication, role verification, authorization, request validation, and secure communication with the AI service. The AI backend will handle intent understanding, agent routing, prompts, LLM provider communication, agent processing, usage and cost tracking, and structured responses.

The AI backend must not receive unrestricted database access. Future data access must use explicitly approved, authenticated backend APIs.