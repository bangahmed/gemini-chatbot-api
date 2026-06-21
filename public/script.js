// ============================================
// Chatbot Frontend - Vanilla JavaScript
// ============================================

// DOM Elements
const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');

// Conversation history to maintain context
let conversationHistory = [];

// ============================================
// Event Listeners
// ============================================

form.addEventListener('submit', handleFormSubmit);

// Allow Enter key to send (Shift+Enter for new line if needed)
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    form.dispatchEvent(new Event('submit'));
  }
});

// ============================================
// Main Handler
// ============================================

async function handleFormSubmit(e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  
  // Validate input
  if (!userMessage) {
    return;
  }

  // Clear input field
  input.value = '';
  input.focus();

  // Step 1: Add user message to chat box
  appendMessage('user', userMessage);

  // Step 2: Add user message to conversation history
  conversationHistory.push({
    role: 'user',
    text: userMessage
  });

  // Step 3: Show loading animation bot message
  const thinkingElement = appendMessage('bot', '');
  thinkingElement.classList.add('loading');
  thinkingElement.innerHTML = '<span class="loader"></span>';
  thinkingElement.dataset.thinking = 'true';

  try {
    // Step 4: Send POST request to backend
    const response = await sendChatRequest(conversationHistory);

    // Step 5: Extract AI response
    const aiResponse = response.result;

    if (!aiResponse) {
      throw new Error('No response received from server');
    }

    // Step 6: Add AI response to conversation history
    conversationHistory.push({
      role: 'model',
      text: aiResponse
    });

    // Step 7: Replace loading animation with actual response
    thinkingElement.classList.remove('loading');
    thinkingElement.innerHTML = parseMarkdown(aiResponse);
    delete thinkingElement.dataset.thinking;

  } catch (error) {
    console.error('Error:', error);

    // Handle error gracefully
    const errorMessage = error.message === 'No response received from server'
      ? 'Sorry, no response received.'
      : 'Failed to get response from server.';

    thinkingElement.classList.remove('loading');
    thinkingElement.textContent = errorMessage;
    thinkingElement.classList.add('error');
    delete thinkingElement.dataset.thinking;
  }
}

// ============================================
// API Communication
// ============================================

async function sendChatRequest(conversation) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      conversation: conversation
    })
  });

  if (!response.ok) {
    throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();

  if (!data || typeof data !== 'object') {
    throw new Error('Invalid response format from server');
  }

  return data;
}

// ============================================
// DOM Utilities
// ============================================

/**
 * Parse simple markdown to HTML
 * Supports: headings, bold, lists, horizontal rules, line breaks
 */
function parseMarkdown(markdown) {
  if (!markdown) return '';

  let html = markdown
    // Escape HTML special characters (but not markdown syntax)
    .split('&').join('&amp;')
    .split('<').join('&lt;')
    .split('>').join('&gt;');

  // Horizontal rules: ---
  html = html.replace(/^---+$/gm, '<hr class="md-hr">');

  // Headings: # Heading, ## Heading, etc.
  html = html.replace(/^### (.*?)$/gm, '<h3 class="md-h3">$1</h3>');
  html = html.replace(/^## (.*?)$/gm, '<h2 class="md-h2">$1</h2>');
  html = html.replace(/^# (.*?)$/gm, '<h1 class="md-h1">$1</h1>');

  // Bold: **text** or __text__
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__(.*?)__/g, '<strong>$1</strong>');

  // Italic: *text* or _text_ (but not * in lists, so be more specific)
  html = html.replace(/([^*])\*([^*]+?)\*([^*]|$)/g, '$1<em>$2</em>$3');
  html = html.replace(/([^_])_([^_]+?)_([^_]|$)/g, '$1<em>$2</em>$3');

  // Process lines for lists and paragraphs
  const lines = html.split('\n');
  let inList = false;
  let processedLines = [];

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    
    // Check if line is a list item
    if (/^\* /.test(trimmed) || /^- /.test(trimmed)) {
      const item = trimmed.replace(/^[\*\-] /, '');
      if (!inList) {
        processedLines.push('<ul class="md-list">');
        inList = true;
      }
      processedLines.push(`<li>${item}</li>`);
    } else {
      // Close list if we were in one
      if (inList) {
        processedLines.push('</ul>');
        inList = false;
      }
      
      // Add non-empty lines as paragraphs
      if (trimmed !== '') {
        // Skip if line is already an HTML tag (heading, hr)
        if (trimmed.startsWith('<')) {
          processedLines.push(line);
        } else {
          processedLines.push(`<p>${trimmed}</p>`);
        }
      }
    }
  });

  // Close list if document ends in a list
  if (inList) {
    processedLines.push('</ul>');
  }

  html = processedLines.join('');

  return html;
}

function appendMessage(sender, text) {
  const messageDiv = document.createElement('div');
  messageDiv.classList.add('message', sender);
  messageDiv.textContent = text;

  chatBox.appendChild(messageDiv);

  // Auto-scroll to latest message
  chatBox.scrollTop = chatBox.scrollHeight;

  return messageDiv;
}
