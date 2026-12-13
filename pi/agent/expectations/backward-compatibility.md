# Preserve backward compatibility for shipped contracts

Before touching a public API, persistence format, or wire protocol, check whether it has shipped (inspect
releases, version history, consumers, and repository instructions; ask the user if it remains unclear). For
unshipped contracts, skip legacy compatibility rather than adding premature complexity. For shipped contracts,
treat backward compatibility as a hard constraint and design for it up front.
