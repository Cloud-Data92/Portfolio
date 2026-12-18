# A personal assistant for iMessage

A private home-lab project. This page documents the design only; the application and personal data are not published.

I wanted to ask for a small task from my phone without turning every message into permission to act. The useful distinction was between reading information, preparing a change, and taking an action. The service uses a tool registry to declare what each tool can do and checks permissions before a tool runs. The model can suggest a call; it does not grant itself permission.

Two things I would test before extending it: an unknown sender cannot invoke private tools, and a failed external call returns a clear error instead of running a different action.
