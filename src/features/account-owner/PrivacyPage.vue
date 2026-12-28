<script setup>
/**
 * What the site stores, where, who can read it and how to delete it (#805), at /privacy. Every statement here describes the
 * code: change the page when what is stored, who may read it (firestore.rules) or what a deletion removes changes.
 */
</script>
<template>
  <q-layout view="hHh lpR fFf">
    <q-header elevated>
      <q-toolbar>
        <q-btn flat dense no-caps icon="arrow_back" label="Home" to="/" class="q-mr-sm" />
        <q-toolbar-title class="text-subtitle1">Privacy</q-toolbar-title>
      </q-toolbar>
    </q-header>
    <q-page-container>
      <q-page class="q-pa-lg q-mx-auto" style="max-width:860px">
        <p>This page covers Time Tracker, Game Manager and the one account they share. It does not cover CritCrafter, which has <a class="text-light-blue-3" href="https://critcrafter.com/privacy">its own privacy page</a>, or the rest of the site, such as Game Timer and Movie Vote rooms, or Dungeon Runner.</p>

        <h2 class="text-h6 q-mb-xs">Stored in your browser</h2>
        <p>This stays on your device. It is kept until you delete it or clear this site's data in your browser.</p>
        <ul>
          <li><b>Your sign-in</b>, until you sign out.</li>
          <li><b>Time Tracker</b>: the running timer, and for each account what you were working on and how you like the screen set up, including the name you put on invoices.</li>
          <li><b>Game Manager</b>: the link between a play session and its turn timer, including the players' names and colours, and the timer's own players.</li>
        </ul>

        <h2 class="text-h6 q-mb-xs">Stored in the cloud</h2>
        <p>Cloud data is kept in Google Firebase.</p>
        <ul>
          <li><b>Your account</b>: your email address and how you sign in. Signing in with Google gives the account your Google name and picture. Signing in with email gives Firebase your password; the site does not keep it.</li>
          <li><b>Time Tracker</b>: your clients, projects and rates, time entries and their descriptions, invoices, the name you put on invoices, and your client invoice links.</li>
          <li><b>Game Manager</b>: the people you record and their colours, your game collection, and your play sessions with who was there, scores and turn times.</li>
        </ul>

        <h2 class="text-h6 q-mb-xs">Who else can read your data</h2>
        <ul>
          <li>Your Time Tracker and Game Manager data can be read only by your account, with the exception below.</li>
          <li><b>Client invoice links.</b> Anyone who has a Time Tracker client's link can read that client's name and invoices, including the lines on them, and can change the amount marked as paid.</li>
          <li>If you run Game Manager's turn timer as a multiplayer room, players' names and colours go into a Game Timer room, which others can join.</li>
          <li>The person who runs this site administers the database and can see what is stored in it.</li>
        </ul>

        <h2 class="text-h6 q-mb-xs">Other companies involved</h2>
        <ul>
          <li><b>GitHub Pages</b> serves the site.</li>
          <li><b>Google</b> provides Firebase (sign-in, database and server functions) and the fonts.</li>
          <li><b>Cloudflare Web Analytics</b> counts visits. Its script sends Cloudflare the address of the pages you open. For a client invoice link, that address contains the link's key.</li>
          <li><b>BoardGameGeek</b>: Game Manager's game searches go through the site's server, and game pictures load from BoardGameGeek.</li>
        </ul>

        <h2 class="text-h6 q-mb-xs">Deleting your account</h2>
        <p>Ask to have your account deleted using the contact details on the <router-link class="text-light-blue-3" to="/about">About page</router-link>. Deleting it removes everything in Time Tracker (including client invoice links), everything in Game Manager and the account itself. It does not remove anything stored in your browsers.</p>

        <h2 class="text-h6 q-mb-xs">Questions</h2>
        <p>Contact details are on the <router-link class="text-light-blue-3" to="/about">About page</router-link>.</p>
      </q-page>
    </q-page-container>
  </q-layout>
</template>
