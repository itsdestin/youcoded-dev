# My YouCoded and Incognito
Goal: Give everyday chats a built-in home project and private chats a clean, separate place, instead of No folder and Home.
## my-youcoded | My YouCoded, the built-in project | current
- D5 | 2026-09-23 | chat:231d9152-b63d-4033-a6e6-4e19dc8f39c8 | pic: none
  Said in chat, asked whether a skill turned on in Your Assistant is automatic in every project, or only in chats belonging to Your Assistant.
  > eh maybe just in conversations belonging there.
- D6 | 2026-12-26 | polish-review#b-s9 | pic: none
  Asked about global and project instructions.
  > ehh. i think i may want to come back to this? i thought i had remembered us previously doing extensive ui/backend design work on this, and i still think there may be value in helping users more clearly manage global VS project-specific instructions and such.
- D7 | 2026-09-23 | chat:2f664389-a6a3-479c-8a15-99413e2175cf | pic: none
  Said in chat, about: where skills and connected services for all projects are managed.
  > global skills/mcps can be managed in the new "home/Your Assistant" project that i believe should currently be on the roadmap somewhere.
- D10 | 2026-09-19 | chat:a4768512-19d9-4e0d-9c89-fd9f373b5bea | pic: none
  Said in chat, about: a built-in project, then called Your Assistant and since 2026-12-27 My YouCoded
  > I want to make a new kind of default project that the app comes pre installed with that acts you know, lives in the p personal space, the project space or whatever, like a a new like new coded managed project um that exists by default. And this project is just going to be called your assistant. Or something like that.
- D11 | 2026-09-19 | chat:a4768512-19d9-4e0d-9c89-fd9f373b5bea | pic: none
  Said in chat, about: the first-run tour points at the built-in project
  > And we will need to change our tutorial slightly to uh kind of highlight this project and kind of frame it as like your assistant itself is a project. your assistant and the rules it follows and the ways it behaves and the things it knows about you and the way it interacts with all of your various tasks and other projects and such, that is something that you get to build and design and change your way. Um it'll work Fine if you don't change anything, but you have this option.
- D12 | 2026-09-19 | chat:a4768512-19d9-4e0d-9c89-fd9f373b5bea | pic: none
  Said in chat, about: what the built-in project is used for, and what is managed in it
  > it's kinda gonna be like the the home folder. Um it'll be the one that users kind of like use to kind of do any sort of random miscellaneous requests, I think. Um it'll also be the one that they use to kind of like manage um like their big picture like like like whatever, like their big picture assistant preferences, their their global like memory about them, their global plot MD files and such would presumably all be managed from within this project folder.
## incognito | Incognito, private chats | current
- D1 | 2026-12-27 | mesh-sync.simplify#Q-80 | pic: none
  Asked whether files made in a No folder chat should come along when it moves to another device.
  > i think this doesnt really matter. cuz we eventually plan to replace no folder/home with new incognito/your assistant (which i just realized we should change to "my youcoded" on relevant card) options. i assume incognito will not have real files to sync at all, while "my youcoded" will be a normal synced project built in to the app. and in that case i'd think this may conflict or not be relevant
- D4 | 2026-09-23 | chat:05880233-29db-4bf0-a8a7-87955108e8e7 | pic: none
  Said in chat, asked whether installed skills should be automatic in a chat with no project, while staying available through "/" or the drawer.
  > no project selected (soon to become "incognito" or something akin to it) should not have any auto skills
- D9 | 2026-09-19 | chat:a4768512-19d9-4e0d-9c89-fd9f373b5bea | pic: none
  Said in chat, about: No folder becomes an incognito mode
  > we we kind of added like a no project folder mode a little while ago. Um we didn't really like think that through. Too hard, I didn't test it at all. So part of this is gonna be testing that, making sure that works, and then changing it instead of just no project folder into like an incognito mode.
## folders | No folder, Home and the folder list | current
- D2 | 2026-12-27 | mesh-sync.simplify#Q-81 | pic: none
  Asked which home folder a chat uses after moving to another computer.
  > i think yes. but also we should never really count the "home" folder as a synced or syncable project. this will probably be another special case like "incognito" and "my youcoded". however, when we add "my youcoded", we should not offer home by default and only show home folders if the user explicitly adds to their project list.
- D3 | 2026-12-14 | chat:2cbc4938-f9ed-45bd-b84d-f2a6bc18f872 | pic: none
  Said in chat, about: the folder a new chat starts in on a new install.
  > across the youcoded app, i want to default to "no folder" in the project/folder selector when a user has not added or created any project folders after installing. i think we already have a default project setting/toggle, so we can just build the app with that set to no folder to start? please investigate then explain what you'd change to accomplish this task
  Unsettled: said before My YouCoded had its name; whether it takes this place is asked on the first deck.
- D15 | 2026-12-28 | chat:280fffeb-ef72-4a4a-8ebf-4825ffdf85c3 | pic: none
  Said in chat, about: what this feature replaces
  > Build My YouCoded and Incognito (work item #57). They replace "No folder" and Home.
## later | Later work and neighbouring features | planned
- D8 | 2026-12-26 | polish-review#b-preset | pic: none
  Assistant environments, owned by the polish chat: what each one can switch on or off.
  > you would have a toggle for that environment whether or not it loads Claude MD for the project, and a toggle for whether or not it loads Claude MD for the Um like the global Claude MD. Um and toggle whether or not it works with like rules and stuff in the standard formats and whether or not it has access to MCP servers and such in the standard formats.
- D13 | 2026-09-19 | chat:a4768512-19d9-4e0d-9c89-fd9f373b5bea | pic: none
  Said in chat, about: later: the built-in project hands requests to the right project
  > I think this would also probably be eventually like the assistant that we use for like triage or like dispatch tasks,'cause I do eventually want to get the ability for users to just like from their phone just be like, Hey, do this thing and have that be the end of it, and have their assistant kind of manage that for them and put it in the right place. place and hand off it the right way. Um and so I think they would need some sort of like centralized like prime assistant or like s like like their their their main assistant with their main instructions and like the most optimized context for just like general like handoff type tasks. So this would probably be for that too, if that makes sense.
- D14 | 2026-10-23 | chat:9e25679b-a439-4727-9e5c-e0fe8788f683 | pic: none
  Said in chat, about: later: fully isolated chats and helpers (work item 198)
  > better allowing for fully-isolated "zero-context" sessions and subagents that i can use for either our incognito session work or just independent reviewers of code that cant unintentionally view other documents on my pc or bias their opinions by reading plan docs and such
## unsorted | Not filed yet | current
