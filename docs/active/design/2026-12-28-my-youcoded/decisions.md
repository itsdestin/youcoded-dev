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
- D16 | 2026-12-30 | my-youcoded#U-project | pic: none
  My YouCoded is a normal project that comes with the app. Holds. (answered)
  Approved change: It is there from the first launch, for everyday requests that belong to no other project. It has its own files, chats and instructions, and it syncs like any project.
  Approved notice: The first-run tour introduces it as your assistant, which you can shape your way. It works fine if you change nothing.
- D27 | 2026-12-30 | my-youcoded#Q-devices | pic: none
  Should your global instructions follow you to your other devices? He picked: Yes, everywhere (picked)
  Approved proposal: They sync with My YouCoded. If two devices already have different ones, the app shows both and asks you which to keep, once.
  Approved option text: One set of instructions on all your devices.
  Approved option pro: Change it once and it applies everywhere.
  Approved option con: Notes about one computer reach the others too.
  Approved option con: Claude Code outside YouCoded reads the same file, so it changes there as well.
- D28 | 2026-12-30 | my-youcoded#Q-change | pic: none
  What may someone change about My YouCoded? He picked: Nothing (picked)
  Proposed before his pick: You can rename it and turn its syncing off. You can’t remove it.
  Approved option text: Always the same name, always synced.
  Approved option pro: Help and the tour always match what you see.
  Approved option con: No way to keep it off your other devices.
- D17 | 2026-12-30 | my-youcoded#U-manage | pic: none
  My YouCoded is where you manage your assistant as a whole. Holds.
  > i think a lot of this hasn't been fully fleshed out yet. i still don't think we have project-specific skills in YouCoded yet, or at least not menus. but i think my youcoded should include some pre-built instructions/tooling to help the assistant manage youcoded itself and its settings, along with at least a pointer or something to youcoded-dev so user can use "my youcoded" to actually manage and improve their app and assistant. also, this is where "personal" memories/user profiles should be stored eventually, once we actually figure out that system. that will probably be a separate build tho
  Approved change: Your global instructions, the ones read in every project, are edited there. Skills you turn on there apply only to chats in My YouCoded, not to every project.
  Approved notice: On skills you said “eh maybe” in September, so mark Fails if you now want them to apply everywhere.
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
- D18 | 2026-12-30 | my-youcoded#U-incognito | pic: none
  Incognito replaces “No folder”: a chat with no project and no lasting files. Holds. (answered)
  Approved change: None of your skills start by themselves in it. You can still pick one yourself from the / menu.
  Approved notice: Today “No folder” sounds private but is not. Its chats are kept, searchable and synced like any other, and all of them share one hidden folder.
- D19 | 2026-12-30 | my-youcoded#U-device | pic: none
  An Incognito chat never syncs to your other devices. Holds. (answered)
  Approved change: “Never sync” was my wording, not yours, so please check it. It means you can’t start one on your computer and continue it on your phone.
  Approved notice: It does not hide the chat from the AI company. Your messages still go to whichever model you picked, unless it runs on your own computer.
- D22 | 2026-12-30 | my-youcoded#Q-keep | pic: none
  What is left after you close an Incognito chat? He picked: Nothing is left (picked)
  Approved proposal: Closing the chat removes its text, title, search entries and anything the assistant made in it. The app warns you before closing if it made files.
  Approved option text: It is gone for good when you close it.
  Approved option pro: Matches what Incognito means in a web browser.
  Approved option pro: Nothing to clean up later.
  Approved option con: Close it by accident and it can’t be recovered.
  Approved option con: To keep a file you must save it somewhere first.
- D23 | 2026-12-30 | my-youcoded#Q-know | pic: none
  What may the assistant know about you in Incognito? He picked: Nothing (picked)
  Approved proposal: Incognito starts blank: no global instructions, no notes about you, no connected services. If the environment you picked would load them, Incognito wins.
  Approved option text: A blank assistant, every time.
  Approved option pro: No personal details go out unless you type them.
  Approved option pro: You get an answer not shaped by your notes.
  Approved option con: It ignores how you like answers written, so you may have to repeat it.
  Approved option con: It can’t check your calendar or other services.
- D24 | 2026-12-30 | my-youcoded#Q-reach | pic: none
  May the assistant open files on your computer in Incognito? He picked: Only what you attach (picked)
  Approved proposal: It sees only what you attach. It can still search the web and write files for you to save, but it can’t look around your computer or run commands on it.
  Approved option text: No looking around, no commands.
  Approved option pro: You always know exactly what it has seen.
  Approved option pro: It can’t change anything on your computer.
  Approved option con: Less useful for tasks like “tidy my Downloads”. Those belong in My YouCoded.
- D25 | 2026-12-30 | my-youcoded#Q-which | pic: none
  If an assistant can’t keep these promises, should Incognito still offer it? He picked: Leave it out (picked)
  Approved proposal: I test each one first. Any that passes is offered as normal. One that fails is left out of Incognito, and the list says why.
  Approved option text: Incognito offers only assistants that pass.
  Approved option pro: Incognito always means the same thing.
  Approved option con: If Claude Code fails, someone with only a Claude plan can’t use Incognito.
- D31 | 2026-12-30 | my-youcoded#Q-name | pic: none
  Games already uses the word “Incognito”. Should one of them change? He picked: Rename the Games one (picked)
  Approved proposal: Games says “Appear offline” instead. Incognito then only ever means a private chat.
  Approved option text: It becomes “Appear offline”.
  Approved option pro: One word, one meaning.
  Approved option pro: It says what it does.
  Approved option con: People who know the old word have to notice the change.
- D32 | 2026-12-30 | chat:d90b9369-5b8e-4a03-91bb-40a043ff691f | pic: none
  Said in chat, about: when Incognito is offered at all
  > if a user ONLY has Claude code/antigravity added as providers, we should hide the incognito option altogether. should only appear after user had added a supported provider
## folders | No folder, Home and the folder list | current
- D2 | 2026-12-27 | mesh-sync.simplify#Q-81 | pic: none
  Asked which home folder a chat uses after moving to another computer.
  > i think yes. but also we should never really count the "home" folder as a synced or syncable project. this will probably be another special case like "incognito" and "my youcoded". however, when we add "my youcoded", we should not offer home by default and only show home folders if the user explicitly adds to their project list.
- D15 | 2026-12-28 | chat:280fffeb-ef72-4a4a-8ebf-4825ffdf85c3 | pic: none
  Said in chat, about: what this feature replaces
  > Build My YouCoded and Incognito (work item #57). They replace "No folder" and Home.
- D20 | 2026-12-30 | my-youcoded#U-home | pic: none
  Home is offered only to people who add it themselves. Holds. (answered)
  Approved change: The app stops adding your home folder to the list. On computers that already have it, it leaves the list if no chat was ever started there. It never syncs.
  Approved notice: Chats already held in Home stay in your past chats. Add a project brings the folder back at any time.
- D30 | 2026-12-30 | my-youcoded#Q-old | pic: none
  What happens to your existing “No folder” chats and files? He picked: Move into My YouCoded (picked)
  Approved proposal: They move into My YouCoded, once, on the first start after the update. Nothing is deleted.
  Approved option text: Chats and files together.
  Approved option pro: You see all those files in one place.
  Approved option pro: You can continue the old chats.
  Approved option con: The files start syncing to your other devices.
  Approved option con: My YouCoded doesn’t start empty.
- D29 | 2026-12-30 | my-youcoded#Q-start | pic: none
  Where should a new chat start? He picked: Always My YouCoded
  > always default to my youcoded. never last used. obviously we still allow users to set their own default from settings still. so my youcoded is the "default default" when app is first installed, but can be switched by user at any time once more projects are added
  Proposed before his pick: New installs start in My YouCoded. After that, the form keeps picking the project you used last. It never picks Incognito by itself.
  Approved option text: Unless you set another default in Settings.
  Approved option pro: Always the same, so no surprises.
  Approved option con: One more pick for every chat in another project.
- D33 | 2026-12-30 | my-youcoded#D-start | pic: pictures/start-list.png
  How do you choose Incognito when you start a chat? He picked: In the project list (also: pictures/start-list-on.png, pictures/start-list-phone.png)
  > the warning/explanation of incognito should NOT be bare text at the bottom. i think there should be a pop-up explainer the first time incognito is used that explains how it works (along with a caveat that some cloud providers may retain some data outside of youcoded) along with a pointer to like the privacy policy or something. wherever it makes the most sense for this description to live permanently
  Approved proposal: Pick one of three. None of them shows Incognito to someone who only has Claude Code or Antigravity set up.
  Approved option text: Incognito sits right under My YouCoded, above your projects.
  Approved option pro: One list to look at, as today.
  Approved option pro: The form stays short.
  Approved option con: You only see Incognito after opening the list.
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
- D21 | 2026-12-30 | my-youcoded#U-later | pic: none
  Three related ideas stay out of this build. Holds. (answered)
  Approved change: Sending a request from your phone and having it handed to the right project. Turning skills on or off per project. Helpers that can’t see any of your files.
  Approved notice: They keep their own work items. This build only makes sure My YouCoded and Incognito are ready for them.
- D26 | 2026-12-30 | my-youcoded#Q-about | pic: none
  In the first version, what should your assistant know about you? Something else.
  > i think we should come back to the specifics of the memory system immediately after completing the core of this work. i want to build a much more advanced/comprehensive user memory & profiling system that meets SOTA standards from gpt/claude/hermes/opencode/etc. maybe doom scroll twitter a bit to look for ideas. i think i'd like this to reflect elements from each of my "system brain" and "journal/encyclopedia" systems. and also include a first-time (optional) user intake that both 1) walks people through importing Claude/gpt/Gemini info and also maybe a basic interview to help get some guidance on who the person is, what they want, and how they want to work with their assistant
## incognito-screens | What Incognito shows on screen | current
- D34 | 2026-12-30 | my-youcoded#D-chat | pic: pictures/chat-strip-near.png
  How should an open chat show that it’s Incognito? He picked: A line above the message box (also: pictures/chat-strip-empty.png, pictures/chat-strip.png, pictures/chat-strip-phone.png)
  > i don't think it needs the separate strip above the bar. i think the bare background replacement on the empty chat screen is good. we could also add an "incognito" tag in the session list, similar to the existing "danger" tag. we can also replace the "started with skills/context/etc" banner at the top of the screen with a new incognito version. but no bar above chat, and no new styling in the text input area.
  Approved proposal: Pick one of three marks. It stays in view for the whole chat. The words in the empty chat are the same in all three.
  Approved option text: It sits where the app already shows notices.
  Approved option pro: Right where you are about to type.
  Approved option pro: Room to say what happens on closing.
  Approved option con: Takes one line of the chat.
- D35 | 2026-12-30 | my-youcoded#D-close | pic: pictures/close-rows.png
  What should the warning look like when the chat made files? He picked: Each file, with Save (also: pictures/close-rows-phone.png) (picked)
  Approved proposal: This appears only if the assistant made files. Otherwise the chat closes straight away. Both follow the window-closing popup you approved.
  Approved option text: Save the ones you want, one by one.
  Approved option pro: You see exactly what you’d lose.
  Approved option pro: Keep one file without the rest.
  Approved option con: Gets long with many files, so the list would scroll.
- D38 | 2026-12-30 | my-youcoded#Q-mix | pic: none
  What if you choose Incognito, then a model that can’t keep its promises? Something else.
  > confused about when someone would actually encounter this.
- D39 | 2026-12-30 | my-youcoded#Q-tell | pic: none
  Should Incognito say that your messages still go to the AI company? He picked: Say it in the empty chat
  > plus a line in privacy policy maybe where relevant
  Approved proposal: The empty chat gets one more sentence: “Your messages still go to the company behind the model you chose.” It is left out for models on your own computer.
  Approved option text: One sentence, before the first message.
  Approved option pro: Nobody is misled about privacy.
  Approved option con: The empty chat has one more line to read.
## app-help | Help with YouCoded, inside My YouCoded | current
- D36 | 2026-12-30 | my-youcoded#D-page | pic: none
  Where should My YouCoded keep the things only it has? Something else.
  > this feels strange to me. i largely don't see why this would need separate UI in the projects page. we already have a separate settings page. this would just be like extra built in skills and such that help the assistant work with youcoded when a query is relevant, not new user facing menus
- D37 | 2026-12-30 | my-youcoded#Q-settings | pic: none
  When you ask for a settings change, may the assistant make it by itself? He picked: Everyday ones, yes (picked)
  Approved proposal: Everyday settings change at once, and it tells you what changed. Anything about permissions, sign-ins, money or privacy it never changes. It opens that screen for you instead.
  Approved option text: Themes, sounds and defaults change at once. Sensitive ones stay in your hands.
  Approved option pro: “Make the text bigger” just works.
  Approved option pro: Nothing that protects you can change behind your back.
  Approved option con: You need to know there are two kinds.
## unsorted | Not filed yet | current
