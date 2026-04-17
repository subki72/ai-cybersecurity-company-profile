// Handle contact form submission
document.getElementById('contact-form').addEventListener('submit', function(event) {
    event.preventDefault();

    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const message = document.getElementById('message').value;

    if (!name || !email || !message) {
        showFeedback('Please fill in all fields!', 'error');
        return;
    }

    showFeedback('Your message has been sent. Thank you!', 'success');
    document.getElementById('contact-form').reset();
});

// Display feedback message with appropriate styling
function showFeedback(message, type) {
    const feedbackElement = document.getElementById('form-feedback');
    feedbackElement.textContent = message;
    feedbackElement.className = 'form-feedback ' + (type === 'success' ? 'success' : 'error');
}
