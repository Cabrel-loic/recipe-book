 .. _users:

Users
======================================================================

Starting a new project, it’s highly recommended to set up a custom user model, 
even if the default User model is sufficient for you. 

This model behaves identically to the default user model, 
but you’ll be able to customize it in the future if the need arises.

The application uses Django's database-backed sessions for web and API
authentication. API clients must obtain a CSRF token from
``GET /api/auth/csrf/`` and include it in the ``X-CSRFToken`` header for
unsafe requests. Interactive API documentation is available at
``/api/docs/``.

.. automodule:: recipe_book.users.models
   :members:
   :noindex:

